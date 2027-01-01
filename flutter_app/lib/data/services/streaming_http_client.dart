import 'package:http/http.dart' as http;
import 'streaming_http_client_io.dart'
    if (dart.library.js_interop) 'streaming_http_client_web.dart';

/// Returns a streaming-capable HTTP client on every platform
/// (`FetchClient` using ReadableStream on Web, native `IOClient` on Android/iOS).
http.Client createStreamingHttpClient() => createPlatformStreamingClient();
