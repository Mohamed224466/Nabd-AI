import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

class RecordedVoiceClip {
  final String base64Data;
  final String mimeType;
  const RecordedVoiceClip({required this.base64Data, required this.mimeType});
}

/// Cross-platform (Android + Web) voice recorder returning base64 audio for Gemini multimodal input.
class VoiceRecorderService {
  final AudioRecorder _recorder = AudioRecorder();
  bool _isRecording = false;

  bool get isRecording => _isRecording;

  Future<bool> hasPermission() async {
    try {
      return await _recorder.hasPermission();
    } catch (_) {
      return false;
    }
  }

  Future<bool> start() async {
    try {
      final permitted = await _recorder.hasPermission();
      if (!permitted) return false;

      if (kIsWeb) {
        await _recorder.start(
          const RecordConfig(encoder: AudioEncoder.opus, bitRate: 64000),
          path: '',
        );
      } else {
        final dir = await getTemporaryDirectory();
        final filePath = '${dir.path}/nabd_voice_${DateTime.now().millisecondsSinceEpoch}.m4a';
        await _recorder.start(
          const RecordConfig(encoder: AudioEncoder.aacLc, bitRate: 64000, sampleRate: 16000),
          path: filePath,
        );
      }
      _isRecording = true;
      return true;
    } catch (_) {
      _isRecording = false;
      return false;
    }
  }

  Future<void> cancel() async {
    try {
      await _recorder.cancel();
    } catch (_) {}
    _isRecording = false;
  }

  Future<RecordedVoiceClip?> stopAndRead() async {
    try {
      final path = await _recorder.stop();
      _isRecording = false;
      if (path == null || path.isEmpty) return null;

      if (kIsWeb) {
        final resp = await http.get(Uri.parse(path));
        if (resp.statusCode != 200 || resp.bodyBytes.isEmpty) return null;
        final contentType = resp.headers['content-type']?.split(';').first.trim();
        return RecordedVoiceClip(
          base64Data: base64Encode(resp.bodyBytes),
          mimeType: (contentType != null && contentType.startsWith('audio/')) ? contentType : 'audio/webm',
        );
      } else {
        final bytes = await XFile(path).readAsBytes();
        if (bytes.isEmpty) return null;
        return RecordedVoiceClip(
          base64Data: base64Encode(bytes),
          mimeType: 'audio/mp4',
        );
      }
    } catch (_) {
      _isRecording = false;
      return null;
    }
  }

  Future<void> dispose() async {
    try {
      await _recorder.dispose();
    } catch (_) {}
  }
}
