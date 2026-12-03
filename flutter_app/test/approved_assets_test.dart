import 'dart:convert';
import 'dart:io';

import 'package:conta_a_dois/approved_assets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'ledger_test.dart' show MemoryStore;

class _SystemHttp extends HttpOverrides {}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'serve a interface de produção no mesmo endereço local após reiniciar',
    () async {
      final store = MemoryStore();
      final client = HttpOverrides.runWithHttpOverrides(
        HttpClient.new,
        _SystemHttp(),
      )..findProxy = (_) => 'DIRECT';
      addTearDown(() => client.close(force: true));

      final first = await ApprovedAssetsServer.start(store);
      addTearDown(first.close);
      final url = first.entry;
      final page = await (await client.getUrl(url)).close();
      expect(page.statusCode, 200);
      expect(page.headers.contentType?.mimeType, 'text/html');
      final html = await page.transform(utf8.decoder).join();
      expect(html, contains('<title>Conta a Dois</title>'));
      final script = RegExp(r'<script type="module"[^>]*src="([^"]+)"')
          .firstMatch(html)!
          .group(1)!;
      final js = await (await client.getUrl(url.resolve(script))).close();
      expect(js.statusCode, 200);
      expect(js.headers.contentType?.mimeType, 'text/javascript');
      expect(
        js.headers.value(HttpHeaders.cacheControlHeader),
        contains('immutable'),
      );
      await js.drain<void>();

      expect(first.isPage(url.resolve('#login')), isTrue);
      expect(first.isPage(url.resolve('previews/entrada-motion/')), isFalse);
      expect(first.isPage(url.resolve('previews/identidade/')), isFalse);
      expect(first.isPage(url.resolve('previews/estudos/')), isFalse);
      expect(first.isPage(Uri.parse('https://example.com/')), isFalse);
      final missing = await (await client.getUrl(
        url.resolve('ficheiro-inexistente'),
      )).close();
      expect(missing.statusCode, 404);
      await missing.drain<void>();
      await first.close();

      final restarted = await ApprovedAssetsServer.start(store);
      addTearDown(restarted.close);
      expect(restarted.entry, url);
    },
  );
}
