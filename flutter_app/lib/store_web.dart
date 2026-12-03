import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:web/web.dart' as web;

import 'store.dart';

LedgerStore openStore() => _BrowserStore();

class _BrowserStore extends LedgerStore {
  @override
  Future<String?> read(String key) async =>
      web.window.localStorage.getItem(key);

  @override
  Future<void> update(String key, String Function(String?) apply) async {
    void write() {
      final storage = web.window.localStorage;
      storage.setItem(key, apply(storage.getItem(key)));
    }

    final navigator = web.window.navigator;
    if (!navigator.has('locks')) {
      write();
      return;
    }
    Object? error;
    StackTrace? stack;
    await navigator.locks
        .request(
          key,
          ((web.Lock? _) {
            try {
              write();
            } catch (exception, trace) {
              error = exception;
              stack = trace;
            }
          }).toJS,
        )
        .toDart;
    if (error != null) Error.throwWithStackTrace(error!, stack!);
  }
}
