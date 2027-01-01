import 'dart:convert';
import 'dart:typed_data';
import 'package:audioplayers/audioplayers.dart';
import 'package:http/http.dart' as http;

/// Ultra-fast TTS playback using our Cloudflare Worker (`nabd-tts.mo6988676.workers.dev`)
/// with sentence chunking & background prefetch for near-zero latency.
class TtsService {
  static const String workerUrl = 'https://nabd-tts.mo6988676.workers.dev';
  final AudioPlayer _player = AudioPlayer();
  int _sessionId = 0;

  List<String> _splitChunks(String text) {
    final clean = text.replaceAll(RegExp(r'[*_`#]+'), ' ').replaceAll(RegExp(r'\s+'), ' ').trim();
    if (clean.isEmpty) return const [];
    final sentences = clean.split(RegExp(r'(?<=[.!؟?\n])\s+')).where((s) => s.trim().isNotEmpty);
    final chunks = <String>[];
    var cur = '';
    for (final s in sentences) {
      final limit = chunks.isEmpty ? 110 : 220;
      if (cur.isEmpty) {
        cur = s;
      } else if (cur.length + 1 + s.length <= limit) {
        cur = '$cur $s';
      } else {
        chunks.add(cur.trim());
        cur = s;
      }
    }
    if (cur.trim().isNotEmpty) chunks.add(cur.trim());
    return chunks;
  }

  Future<Uint8List?> _fetchAudioBytes(String chunk, String lang) async {
    try {
      final res = await http
          .post(
            Uri.parse(workerUrl),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'text': chunk, 'lang': lang}),
          )
          .timeout(const Duration(seconds: 12));
      if (res.statusCode == 200 && res.bodyBytes.isNotEmpty) {
        return res.bodyBytes;
      }
    } catch (_) {
      // ignore network error cleanly
    }
    return null;
  }

  Future<void> speak(String text, {String lang = 'ar', void Function()? onComplete}) async {
    await stop();
    final chunks = _splitChunks(text);
    if (chunks.isEmpty) {
      onComplete?.call();
      return;
    }
    final sid = ++_sessionId;
    Future<Uint8List?>? nextFetch = _fetchAudioBytes(chunks[0], lang);

    for (var i = 0; i < chunks.length; i++) {
      if (_sessionId != sid) return;
      final currentFetch = nextFetch;
      nextFetch = (i + 1 < chunks.length) ? _fetchAudioBytes(chunks[i + 1], lang) : null;

      final bytes = await currentFetch;
      if (_sessionId != sid) return;
      if (bytes == null || bytes.isEmpty) continue;

      try {
        await _player.play(BytesSource(bytes));
        await _player.onPlayerComplete.first.timeout(const Duration(seconds: 45));
      } catch (_) {
        // continue to next chunk
      }
    }
    if (_sessionId == sid) {
      onComplete?.call();
    }
  }

  Future<void> stop() async {
    _sessionId++;
    try {
      await _player.stop();
    } catch (_) {}
  }

  void dispose() {
    _sessionId++;
    _player.dispose();
  }
}
