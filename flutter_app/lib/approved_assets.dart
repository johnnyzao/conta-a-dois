import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';

import 'store.dart';

const approvedAssets = 'assets/approved/';
const _portKey = 'conta-a-dois:interface-port';
final _fingerprinted = RegExp(r'^assets/.+-[A-Za-z0-9_-]{8}\.[a-z0-9]+$');

class ApprovedAssetsServer {
  ApprovedAssetsServer._(this._server, this._assets);
  final HttpServer _server;
  final Set<String> _assets;
  Uri get entry =>
      Uri(scheme: 'http', host: 'localhost', port: _server.port, path: '/');

  static Future<ApprovedAssetsServer> start(LedgerStore store) async {
    final manifest = await AssetManifest.loadFromAssetBundle(rootBundle);
    final assets = manifest
        .listAssets()
        .where((path) => path.startsWith(approvedAssets))
        .map((path) => path.substring(approvedAssets.length))
        .toSet();
    if (!assets.contains('index.html')) {
      throw StateError('Corre npm run build:app para preparar a interface.');
    }

    // The browser storage belongs to this origin and must survive app restarts.
    final saved = await store.read(_portKey);
    final port = int.tryParse(saved ?? '') ?? 0;
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, port);
    try {
      if (saved == null) await store.update(_portKey, (_) => '${server.port}');
      final bundle = ApprovedAssetsServer._(server, assets);
      server.listen((request) => unawaited(bundle._serve(request)));
      return bundle;
    } catch (_) {
      await server.close(force: true);
      rethrow;
    }
  }

  bool isPage(Uri url) {
    if (url.origin != entry.origin) return false;
    final path = _path(url);
    return path.endsWith('.html') && _assets.contains(path);
  }

  static String _path(Uri uri) {
    final path = uri.path;
    return path.endsWith('/')
        ? '${path.substring(1)}index.html'
        : path.substring(1);
  }

  Future<void> _serve(HttpRequest request) async {
    final response = request.response;
    try {
      if (request.headers.value(HttpHeaders.hostHeader) !=
          'localhost:${entry.port}') {
        response.statusCode = HttpStatus.forbidden;
        return;
      }
      if (request.method != 'GET' && request.method != 'HEAD') {
        response.statusCode = HttpStatus.methodNotAllowed;
        return;
      }
      final path = _path(request.uri);
      if (!_assets.contains(path)) {
        response.statusCode = HttpStatus.notFound;
        return;
      }
      final bytes = await rootBundle.load('$approvedAssets$path');
      response.headers
        ..contentType = _mime(path)
        ..set(
          HttpHeaders.cacheControlHeader,
          _fingerprinted.hasMatch(path)
              ? 'public, max-age=31536000, immutable'
              : 'no-cache',
        )
        ..set(
          'Content-Security-Policy',
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
              "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        )
        ..set('X-Content-Type-Options', 'nosniff');
      response.contentLength = bytes.lengthInBytes;
      if (request.method == 'GET') {
        response.add(
          bytes.buffer.asUint8List(bytes.offsetInBytes, bytes.lengthInBytes),
        );
      }
    } catch (_) {
      response.statusCode = HttpStatus.internalServerError;
    } finally {
      await response.close();
    }
  }

  Future<void> close() => _server.close(force: true);

  static ContentType _mime(String path) => switch (path.split('.').last) {
    'html' => ContentType.html,
    'js' => ContentType('text', 'javascript', charset: 'utf-8'),
    'css' => ContentType('text', 'css', charset: 'utf-8'),
    'svg' => ContentType('image', 'svg+xml'),
    'jpeg' || 'jpg' => ContentType('image', 'jpeg'),
    'woff2' => ContentType('font', 'woff2'),
    'png' => ContentType('image', 'png'),
    'json' => ContentType.json,
    _ => ContentType.binary,
  };
}
