import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/services/ai_streaming_service.dart';
import '../../../data/services/tts_service.dart';
import '../../../data/services/voice_recorder_service.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_icons.dart';
import '../../core/app_state.dart';

class AssistantScreen extends StatefulWidget {
  final AppState appState;
  const AssistantScreen({super.key, required this.appState});

  @override
  State<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends State<AssistantScreen> {
  final _inputCtrl = TextEditingController();
  final _keyCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();
  final _aiService = AiStreamingService();
  final _tts = TtsService();
  final _recorder = VoiceRecorderService();
  final _picker = ImagePicker();

  late List<ChatMessage> _messages;
  bool _showKeyPanel = false;
  bool _streaming = false;
  bool _recording = false;
  bool _autoSpeak = false;
  int _recordSeconds = 0;
  Timer? _recordTimer;
  String? _speakingId;
  String? _errorMsg;
  final List<String> _attachedImages = [];

  static const _dialects = [
    ('egyptian', 'مصري 🇪🇬'),
    ('gulf', 'خليجي'),
    ('levantine', 'شامي'),
    ('msa', 'فصحى'),
  ];

  @override
  void initState() {
    super.initState();
    _keyCtrl.text = widget.appState.geminiApiKey;
    _showKeyPanel = widget.appState.geminiApiKey.isEmpty;
    _messages = widget.appState.chatHistory.isNotEmpty
        ? List<ChatMessage>.from(widget.appState.chatHistory)
        : [
            const ChatMessage(
              id: 'welcome',
              role: 'assistant',
              text:
                  'أهلاً بيك في نبض AI! تقدر تكتبلي أو تسجّل رسالة صوتية بالمايك 🎙️ أو تبعت صور الروشتات والتحاليل، وأنا أرد عليك فوراً وأنظّملك أدويتك وقياساتك.',
            ),
          ];
  }

  @override
  void dispose() {
    _recordTimer?.cancel();
    _inputCtrl.dispose();
    _keyCtrl.dispose();
    _scrollCtrl.dispose();
    _tts.dispose();
    _recorder.dispose();
    super.dispose();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOut,
        );
      }
    });
  }

  String _fmtRecordTime(int secs) {
    final m = (secs ~/ 60).toString().padLeft(2, '0');
    final s = (secs % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Future<void> _openPhotoPickerSheet() async {
    if (_streaming || _recording) return;
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('إرفاق صورة روشتة أو تحليل', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              FilledButton.tonalIcon(
                onPressed: () => Navigator.pop(ctx, ImageSource.gallery),
                icon: const Icon(Icons.photo_library_outlined),
                label: const Text('اختيار من المعرض'),
              ),
              const SizedBox(height: 8),
              FilledButton.tonalIcon(
                onPressed: () => Navigator.pop(ctx, ImageSource.camera),
                icon: const Icon(Icons.camera_alt_outlined),
                label: const Text('تصوير بالكاميرا'),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null) return;
    try {
      final picked = await _picker.pickImage(source: source, imageQuality: 70, maxWidth: 1024);
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      setState(() => _attachedImages.add(base64Encode(bytes)));
    } catch (_) {}
  }

  Future<void> _toggleVoiceRecording() async {
    if (_streaming) return;
    setState(() => _errorMsg = null);

    if (_recording) {
      _recordTimer?.cancel();
      final clip = await _recorder.stopAndRead();
      setState(() {
        _recording = false;
        _recordSeconds = 0;
      });
      if (clip == null) {
        setState(() => _errorMsg = 'لم يتم التقاط صوت واضح — حاول مرة أخرى.');
        return;
      }
      await _dispatch(text: '', audioClip: clip);
      return;
    }

    if (widget.appState.geminiApiKey.isEmpty) {
      setState(() {
        _showKeyPanel = true;
        _errorMsg = 'أضف مفتاح Gemini المجاني أولاً لتشغيل المساعد الصوتي.';
      });
      return;
    }

    await _tts.stop();
    setState(() => _speakingId = null);

    final started = await _recorder.start();
    if (!started) {
      setState(() => _errorMsg = 'يرجى السماح بصلاحية الميكروفون للتسجيل الصوتي.');
      return;
    }

    setState(() {
      _recording = true;
      _recordSeconds = 0;
    });
    _recordTimer?.cancel();
    _recordTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _recordSeconds++);
    });
  }

  Future<void> _cancelVoiceRecording() async {
    _recordTimer?.cancel();
    await _recorder.cancel();
    setState(() {
      _recording = false;
      _recordSeconds = 0;
    });
  }

  Future<void> _speak(ChatMessage msg) async {
    if (_speakingId == msg.id) {
      await _tts.stop();
      setState(() => _speakingId = null);
      return;
    }
    setState(() => _speakingId = msg.id);
    await _tts.speak(
      msg.text,
      lang: widget.appState.localeCode,
      onComplete: () {
        if (mounted) setState(() => _speakingId = null);
      },
    );
  }

  Future<void> _send() async {
    final text = _inputCtrl.text.trim();
    if ((text.isEmpty && _attachedImages.isEmpty) || _streaming || _recording) return;
    _inputCtrl.clear();
    await _dispatch(text: text);
  }

  Future<void> _dispatch({required String text, RecordedVoiceClip? audioClip}) async {
    if (widget.appState.geminiApiKey.isEmpty) {
      setState(() {
        _showKeyPanel = true;
        _errorMsg = 'أضف مفتاح Gemini المجاني أولاً لتشغيل المساعد.';
      });
      return;
    }

    final imgs = List<String>.from(_attachedImages);
    final userDisplay = text.isNotEmpty
        ? text
        : (audioClip != null
            ? '🎙️ رسالة صوتية'
            : (imgs.length == 1 ? '📷 صورة طبية مرفقة' : '📷 ${imgs.length} صور طبية مرفقة'));

    final userMsg = ChatMessage(
      id: 'u_${DateTime.now().millisecondsSinceEpoch}',
      role: 'user',
      text: userDisplay,
    );
    final botId = 'a_${DateTime.now().millisecondsSinceEpoch + 1}';

    setState(() {
      _errorMsg = null;
      _attachedImages.clear();
      _streaming = true;
      _messages.add(userMsg);
      _messages.add(ChatMessage(id: botId, role: 'assistant', text: ''));
    });
    _scrollToBottom();

    try {
      final result = await _aiService.streamReply(
        apiKey: widget.appState.geminiApiKey,
        userText: text,
        dialect: widget.appState.aiDialect,
        history: _messages.sublist(0, _messages.length - 2),
        profiles: widget.appState.profiles,
        medications: widget.appState.medications,
        vitals: widget.appState.vitals,
        labs: widget.appState.labTests,
        notes: widget.appState.doctorNotes,
        memory: widget.appState.aiMemory,
        base64Images: imgs,
        base64Audio: audioClip?.base64Data,
        audioMime: audioClip?.mimeType ?? 'audio/mp4',
        onToken: (partial) {
          if (!mounted) return;
          setState(() {
            final idx = _messages.indexWhere((m) => m.id == botId);
            if (idx >= 0) {
              _messages[idx] = _messages[idx].copyWith(text: partial);
            }
          });
          _scrollToBottom();
        },
      );

      final immediate = <Map<String, dynamic>>[];
      final pending = <Map<String, dynamic>>[];
      for (final act in result.actions) {
        if (AiStreamingService.confirmRequiredTypes.contains(act['type']?.toString())) {
          pending.add(act);
        } else {
          immediate.add(act);
        }
      }

      final summaries = <String>[];
      for (final act in immediate) {
        final s = await widget.appState.executeAiAction(act);
        if (s != null) summaries.add(s);
      }

      if (!mounted) return;
      final finalText = result.visibleReply.isEmpty ? 'تم.' : result.visibleReply;
      ChatMessage? finalMsg;
      setState(() {
        final idx = _messages.indexWhere((m) => m.id == botId);
        if (idx >= 0) {
          finalMsg = _messages[idx].copyWith(
            text: finalText,
            actionSummaries: summaries,
            pendingActions: pending,
          );
          _messages[idx] = finalMsg!;
        }
        _streaming = false;
      });
      await widget.appState.setChatMessages(_messages);
      if ((_autoSpeak || audioClip != null) && finalMsg != null && finalMsg!.text.isNotEmpty) {
        _speak(finalMsg!);
      }
    } catch (e) {
      final errStr = e.toString();
      if (!mounted) return;
      setState(() {
        _messages.removeWhere((m) => m.id == botId && m.text.isEmpty);
        _streaming = false;
        if (errStr.contains('INVALID_API_KEY')) {
          _showKeyPanel = true;
          _errorMsg = 'مفتاح Gemini غير صحيح — تأكد منه وحاول مرة أخرى.';
        } else if (errStr.contains('RATE_LIMIT')) {
          _errorMsg = 'ضغط مؤقت على المفتاح المجاني — استنى 10 ثواني وجرب تاني.';
        } else {
          _errorMsg = 'تعذر الاتصال بالمساعد — تأكد من الإنترنت وحاول مجدداً.';
        }
      });
    }
  }

  Future<void> _confirmPending(ChatMessage msg) async {
    final summaries = List<String>.from(msg.actionSummaries);
    for (final act in msg.pendingActions) {
      final s = await widget.appState.executeAiAction(act);
      if (s != null) summaries.add(s);
    }
    setState(() {
      final idx = _messages.indexWhere((m) => m.id == msg.id);
      if (idx >= 0) {
        _messages[idx] = _messages[idx].copyWith(
          actionSummaries: summaries,
          pendingResolved: true,
        );
      }
    });
    await widget.appState.setChatMessages(_messages);
  }

  String _describeAction(Map<String, dynamic> act) {
    final type = (act['type'] ?? '').toString();
    final name = (act['name'] ?? act['newName'] ?? '').toString();
    return switch (type) {
      'update_medication' => 'تعديل الدواء «$name»',
      'delete_medication' => 'حذف الدواء «$name»',
      'delete_vital' => 'حذف آخر قياس حيوي',
      'delete_lab_test' => 'حذف التحليل «$name»',
      'delete_doctor_note' => 'حذف ملاحظة الطبيب',
      'rename_profile' => 'تعديل ملف «$name»',
      'delete_profile' => 'حذف ملف «$name»',
      _ => type,
    };
  }

  @override
  Widget build(BuildContext context) {
    final theme = widget.appState.currentTheme;
    return Scaffold(
      backgroundColor: theme.background,
      appBar: AppBar(
        title: const Text('نبض AI', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            tooltip: _autoSpeak ? 'إيقاف القراءة التلقائية' : 'تفعيل القراءة التلقائية للردود',
            onPressed: () {
              if (_autoSpeak) {
                _tts.stop();
                setState(() => _speakingId = null);
              }
              setState(() => _autoSpeak = !_autoSpeak);
            },
            icon: Icon(
              _autoSpeak ? MdiIcons.volumeHigh : MdiIcons.volumeOff,
              color: _autoSpeak ? theme.primary : theme.onSurfaceVariant,
            ),
          ),
          IconButton(
            tooltip: 'مفتاح Gemini',
            onPressed: () => setState(() => _showKeyPanel = !_showKeyPanel),
            icon: const Icon(Icons.key_outlined),
          ),
          IconButton(
            tooltip: 'مسح المحادثة',
            onPressed: () async {
              await _tts.stop();
              await widget.appState.clearChat();
              setState(() {
                _messages = [
                  const ChatMessage(
                    id: 'welcome',
                    role: 'assistant',
                    text: 'تم مسح المحادثة. كيف أقدر أساعدك دلوقتي؟',
                  ),
                ];
              });
            },
            icon: const Icon(Icons.delete_sweep_outlined),
          ),
        ],
      ),
      body: Column(
        children: [
          // Always-visible medical disclaimer
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            color: theme.warningContainer,
            child: Row(
              children: [
                Icon(Icons.info_outline, size: 16, color: theme.onWarningContainer),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'تنبيه: الذكاء الاصطناعي أداة مساعدة فقط ولا يغني عن زيارة الطبيب المختص.',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: theme.onWarningContainer),
                  ),
                ),
              ],
            ),
          ),

          // Dialect selector
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              children: _dialects
                  .map(
                    (d) => Padding(
                      padding: const EdgeInsets.only(left: 6),
                      child: ChoiceChip(
                        showCheckmark: false,
                        label: Text(d.$2, style: const TextStyle(fontSize: 12.5)),
                        selected: widget.appState.aiDialect == d.$1,
                        onSelected: (_) => setState(() => widget.appState.setDialect(d.$1)),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),

          if (_showKeyPanel)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text('مفتاح Gemini المجاني', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _keyCtrl,
                        obscureText: true,
                        decoration: const InputDecoration(
                          hintText: 'AIzaSy...',
                          isDense: true,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          TextButton(
                            onPressed: () => launchUrl(
                              Uri.parse('https://aistudio.google.com/apikey'),
                              mode: LaunchMode.externalApplication,
                            ),
                            child: const Text('احصل على مفتاح مجاني'),
                          ),
                          const Spacer(),
                          FilledButton(
                            onPressed: () async {
                              await widget.appState.setGeminiKey(_keyCtrl.text);
                              setState(() {
                                _showKeyPanel = false;
                                _errorMsg = null;
                              });
                            },
                            child: const Text('حفظ المفتاح'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),

          if (_errorMsg != null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              color: theme.errorContainer,
              child: Text(
                _errorMsg!,
                style: TextStyle(color: theme.onErrorContainer, fontSize: 12.5, fontWeight: FontWeight.w600),
              ),
            ),

          // Chat list
          Expanded(
            child: ListView.builder(
              controller: _scrollCtrl,
              padding: const EdgeInsets.all(12),
              itemCount: _messages.length,
              itemBuilder: (context, idx) {
                final msg = _messages[idx];
                final isUser = msg.role == 'user';
                final isSpeaking = _speakingId == msg.id;

                return Align(
                  alignment: isUser ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.84),
                    decoration: BoxDecoration(
                      color: isUser ? theme.primary : theme.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: isUser ? null : Border.all(color: theme.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          msg.text.isEmpty && _streaming ? 'يكتب الآن…' : msg.text,
                          style: TextStyle(
                            color: isUser ? theme.onPrimary : theme.onBackground,
                            fontSize: 14.5,
                            height: 1.5,
                          ),
                        ),
                        if (msg.actionSummaries.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          ...msg.actionSummaries.map(
                            (s) => Padding(
                              padding: const EdgeInsets.only(top: 4),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(MdiIcons.checkCircle, size: 15, color: theme.success),
                                  const SizedBox(width: 6),
                                  Flexible(
                                    child: Text(s, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                        if (msg.pendingActions.isNotEmpty && !msg.pendingResolved) ...[
                          const SizedBox(height: 10),
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: theme.primaryContainer.withValues(alpha: 0.55),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('تأكيد التعديل / الحذف:', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
                                ...msg.pendingActions.map(
                                  (a) => Text('• ${_describeAction(a)}', style: const TextStyle(fontSize: 12.5)),
                                ),
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    FilledButton(
                                      onPressed: () => _confirmPending(msg),
                                      child: const Text('تأكيد التنفيذ'),
                                    ),
                                    const SizedBox(width: 8),
                                    TextButton(
                                      onPressed: () {
                                        setState(() {
                                          final i = _messages.indexWhere((m) => m.id == msg.id);
                                          if (i >= 0) _messages[i] = _messages[i].copyWith(pendingResolved: true);
                                        });
                                      },
                                      child: const Text('إلغاء'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                        if (!isUser && msg.text.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          InkWell(
                            onTap: () => _speak(msg),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  isSpeaking ? MdiIcons.stop : MdiIcons.volumeHigh,
                                  size: 16,
                                  color: theme.primary,
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  isSpeaking ? 'إيقاف الصوت' : 'استمع للرد',
                                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: theme.primary),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
            ),
          ),

          // Live recording status bar
          if (_recording)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              color: theme.errorContainer,
              child: Row(
                children: [
                  Icon(MdiIcons.recordCircle, size: 18, color: theme.onErrorContainer),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'جاري التسجيل الصوتي… ${_fmtRecordTime(_recordSeconds)} (اضغط زر الإيقاف للإرسال)',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: theme.onErrorContainer,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _cancelVoiceRecording,
                    child: Text('إلغاء', style: TextStyle(color: theme.onErrorContainer, fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
            ),

          if (_attachedImages.isNotEmpty)
            Container(
              height: 76,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: theme.surface,
                border: Border(top: BorderSide(color: theme.border)),
              ),
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _attachedImages.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => Stack(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.memory(
                        base64Decode(_attachedImages[i]),
                        width: 62,
                        height: 62,
                        fit: BoxFit.cover,
                      ),
                    ),
                    Positioned(
                      top: 2,
                      right: 2,
                      child: InkWell(
                        onTap: () => setState(() => _attachedImages.removeAt(i)),
                        child: CircleAvatar(
                          radius: 10,
                          backgroundColor: theme.error,
                          child: Icon(MdiIcons.close, size: 13, color: Colors.white),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

          // Sleek Pill Composer matching original Expo AssistantScreen (Mic + Pill Input with Photo + Send)
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              decoration: BoxDecoration(
                color: theme.surface,
                border: Border(top: BorderSide(color: theme.border)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  // Voice Recording Mic Button
                  Tooltip(
                    message: _recording ? 'إيقاف وإرسال الصوت' : 'تسجيل رسالة صوتية',
                    child: Material(
                      color: _recording ? theme.error : theme.primaryContainer,
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: _streaming ? null : _toggleVoiceRecording,
                        child: SizedBox(
                          width: 44,
                          height: 44,
                          child: Icon(
                            _recording ? MdiIcons.stop : MdiIcons.microphone,
                            size: 22,
                            color: _recording ? Colors.white : theme.primary,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),

                  // Sleek Pill Input with inline Image Attach
                  Expanded(
                    child: Container(
                      decoration: BoxDecoration(
                        color: theme.background,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: theme.border),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      child: Row(
                        children: [
                          IconButton(
                            tooltip: 'إرفاق صورة',
                            visualDensity: VisualDensity.compact,
                            onPressed: (_streaming || _recording) ? null : _openPhotoPickerSheet,
                            icon: Icon(MdiIcons.imagePlus, size: 22, color: theme.primary),
                          ),
                          Expanded(
                            child: TextField(
                              controller: _inputCtrl,
                              enabled: !_streaming && !_recording,
                              minLines: 1,
                              maxLines: 4,
                              textInputAction: TextInputAction.send,
                              onSubmitted: (_) => _send(),
                              decoration: const InputDecoration(
                                hintText: 'اكتب سؤالك أو أمرك هنا…',
                                border: InputBorder.none,
                                enabledBorder: InputBorder.none,
                                focusedBorder: InputBorder.none,
                                filled: false,
                                isDense: true,
                                contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 10),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),

                  // Circular Send Button
                  Material(
                    color: _streaming ? theme.border : theme.primary,
                    shape: const CircleBorder(),
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: (_streaming || _recording) ? null : _send,
                      child: SizedBox(
                        width: 44,
                        height: 44,
                        child: _streaming
                            ? const Center(
                                child: SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                ),
                              )
                            : Icon(MdiIcons.send, size: 20, color: theme.onPrimary),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
