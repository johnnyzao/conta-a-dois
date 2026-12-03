import 'dart:async';
import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import 'approved_assets.dart';
import 'design.dart';
import 'exchange.dart';
import 'store.dart';

class ApprovedApp extends StatelessWidget {
  const ApprovedApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Conta a Dois',
    debugShowCheckedModeBanner: false,
    theme: appTheme(),
    home: const _ApprovedScreen(),
  );
}

class _ApprovedScreen extends StatefulWidget {
  const _ApprovedScreen();

  @override
  State<_ApprovedScreen> createState() => _ApprovedScreenState();
}

class _ApprovedScreenState extends State<_ApprovedScreen> {
  final _store = openLedgerStore();
  ApprovedAssetsServer? _assets;
  WebViewController? _web;
  String? _error;
  bool _ready = false;
  bool _canGoBack = false;

  @override
  void initState() {
    super.initState();
    unawaited(_start());
  }

  @override
  void dispose() {
    unawaited(_assets?.close());
    super.dispose();
  }

  Future<void> _start() async {
    setState(() {
      _ready = false;
      _error = null;
    });
    try {
      final assets = _assets ?? await ApprovedAssetsServer.start(_store);
      if (!mounted) {
        await assets.close();
        return;
      }
      _assets = assets;
      final web = WebViewController();
      _web = web;
      await web.setJavaScriptMode(JavaScriptMode.unrestricted);
      await web.setBackgroundColor(espresso);
      await web.addJavaScriptChannel(
        'ContaADoisNative',
        onMessageReceived: (message) => unawaited(_download(web, message)),
      );
      await web.addJavaScriptChannel(
        'ContaADoisStorage',
        onMessageReceived: (message) => unawaited(_storage(web, message)),
      );
      await web.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            final url = Uri.tryParse(request.url);
            return url != null &&
                    (url.scheme == 'http' || url.scheme == 'https') &&
                    assets.isPage(url)
                ? NavigationDecision.navigate
                : NavigationDecision.prevent;
          },
          onPageFinished: (_) => unawaited(_checkBack(web)),
          onUrlChange: (_) => unawaited(_checkBack(web)),
          onWebResourceError: (failure) {
            if (failure.isForMainFrame == true && mounted) {
              setState(
                () => _error = 'A aplicação não abriu neste dispositivo.',
              );
            }
          },
        ),
      );
      final platform = web.platform;
      if (platform is AndroidWebViewController) {
        await platform.setOnShowFileSelector((_) async {
          try {
            final file = await FilePicker.pickFile(
              type: FileType.custom,
              allowedExtensions: ['json'],
            );
            return file == null ? [] : [file.uri.toString()];
          } catch (_) {
            if (mounted) _notice('Não foi possível abrir o ficheiro.');
            return [];
          }
        });
      }
      if (mounted) setState(() {});
      await web.loadRequest(assets.entry);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'A aplicação não abriu. Tenta novamente.');
      }
    }
  }

  Future<void> _storage(
    WebViewController web,
    JavaScriptMessage message,
  ) async {
    if (!mounted || !identical(web, _web)) return;
    String? id;
    var starting = false;
    Map<String, Object?> reply;
    try {
      final request = jsonDecode(message.message) as Map<String, dynamic>;
      id = request['id'] as String;
      final operation = request['operation'];
      final key = _store.key(Space.real);
      switch (operation) {
        case 'open':
          starting = true;
          final legacy = request['legacy'] as String?;
          final first = await _store.read(_sqliteLedgerMarker) == null;
          if (first && legacy != null) {
            await _store.update(key, (_) => legacy);
          }
          if (first) await _store.update(_sqliteLedgerMarker, (_) => '1');
          reply = {'value': await _store.read(key) == null ? null : '1'};
        case 'read':
          reply = {'value': await _store.read(key)};
        case 'write':
          final next = request['snapshot'] as String;
          final expected = request['expectedRevision'] as int?;
          final nextRevision = (jsonDecode(next) as Map)['revision'];
          if (nextRevision != (expected ?? -1) + 1) {
            throw const FormatException('Revisão inválida.');
          }
          await _store.update(key, (current) {
            final revision = current == null
                ? null
                : (jsonDecode(current) as Map)['revision'];
            if (revision != expected) throw const RevisionConflict();
            return next;
          });
          reply = {'value': null};
        default:
          throw const FormatException('Operação inválida.');
      }
    } on RevisionConflict {
      reply = {'error': const RevisionConflict().toString()};
    } catch (_) {
      reply = {'error': 'Não foi possível aceder à base de dados local.'};
    }
    if (id == null || !mounted || !identical(web, _web)) return;
    try {
      if (starting) setState(() => _ready = true);
      await web.runJavaScript(
        'window.contaADoisStorageReply?.(${jsonEncode(id)}, ${jsonEncode(reply)})',
      );
    } catch (_) {
      if (mounted && identical(web, _web)) {
        setState(
          () => _error = 'A aplicação não conseguiu abrir os dados locais.',
        );
      }
    }
  }

  static const _sqliteLedgerMarker = 'conta-a-dois:sqlite-ledger';

  Future<void> _checkBack(WebViewController web) async {
    final canGoBack = await web.canGoBack();
    if (mounted && identical(web, _web) && canGoBack != _canGoBack) {
      setState(() => _canGoBack = canGoBack);
    }
  }

  Future<void> _goBack(WebViewController web) async {
    Object? dismissed;
    try {
      dismissed = await web.runJavaScriptReturningResult('''
      (() => {
        const dialog = document.querySelector('dialog[data-ec-picker][open]')
          ?? [...document.querySelectorAll('dialog[open]')].at(-1);
        if (dialog) {
          dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
          return true;
        }
        const menu = document.querySelector('#workspace-menu.open .workspace-drawer-toggle');
        if (menu) {
          menu.click();
          return true;
        }
        const month = document.querySelector('.month-trigger[aria-expanded="true"]');
        if (month) {
          month.click();
          return true;
        }
        const popup = document.querySelector('.workspace-topbar :is(.workspace-popover, .workspace-search)');
        if (popup) {
          popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          return true;
        }
        return false;
      })()
    ''');
    } on PlatformException {
      // The document may be changing when Android dispatches the back action.
    }
    if (dismissed != true &&
        dismissed != 'true' &&
        mounted &&
        identical(web, _web)) {
      await web.goBack();
    }
  }

  Future<void> _download(
    WebViewController web,
    JavaScriptMessage message,
  ) async {
    if (!mounted || !identical(web, _web)) return;
    String? id;
    Map<String, Object?> reply;
    try {
      final data = jsonDecode(message.message) as Map<String, dynamic>;
      id = data['id'] as String?;
      if (data case {
        'name': final String name,
        'contents': final String text,
        'type': final String type,
      }) {
        final fileName = RegExp(r'^conta-a-dois-[a-zA-Z0-9-]+\.(json|csv)$');
        if (!fileName.hasMatch(name) ||
            !['application/json', 'text/csv'].contains(type.split(';').first)) {
          throw const FormatException('Formato de exportação inválido.');
        }
        final saved = await exportFile(name, text, type);
        reply = {'value': saved == null ? null : 'saved'};
      } else {
        throw const FormatException('Formato de exportação inválido.');
      }
    } catch (_) {
      reply = {'error': 'Não foi possível exportar o ficheiro.'};
    }
    if (!mounted || !identical(web, _web)) return;
    if (id == null) {
      if (reply['error'] case final String error) _notice(error);
      return;
    }
    try {
      await web.runJavaScript(
        'window.contaADoisExportReply?.(${jsonEncode(id)}, ${jsonEncode(reply)})',
      );
    } on PlatformException {
      // The WebView may be navigating away from the requester.
    }
  }

  void _notice(String message) =>
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_canGoBack,
    onPopInvokedWithResult: (popped, _) {
      if (_web case final web? when !popped && _canGoBack) {
        unawaited(_goBack(web));
      }
    },
    child: AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: espresso,
        body: SafeArea(
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (_web case final web?)
                WebViewWidget(controller: web, key: ObjectKey(web)),
              if (!_ready || _error != null)
                ColoredBox(
                  color: espresso,
                  child: Center(
                    child: _error == null
                        ? const CircularProgressIndicator()
                        : Padding(
                            padding: const EdgeInsets.all(24),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(_error!, textAlign: TextAlign.center),
                                const SizedBox(height: 12),
                                FilledButton(
                                  onPressed: _start,
                                  child: const Text('Tentar novamente'),
                                ),
                              ],
                            ),
                          ),
                  ),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}
