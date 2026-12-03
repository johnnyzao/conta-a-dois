import 'ledger.dart';
import 'store_native.dart'
    if (dart.library.js_interop) 'store_web.dart'
    as platform;

enum Space { real, demo }

class RevisionConflict implements Exception {
  const RevisionConflict();
  @override
  String toString() =>
      'Os dados mudaram noutra janela. Recarrega antes de guardar.';
}

abstract class LedgerStore {
  Future<String?> read(String key);
  Future<void> update(String key, String Function(String?) apply);
  String key(Space space) => 'conta-a-dois:v1:${space.name}';

  Future<Ledger?> load(Space space) async {
    final snapshot = await read(key(space));
    return snapshot == null ? null : Ledger.decode(snapshot);
  }

  Future<Ledger> save(Space space, Ledger draft, int? expectedRevision) async {
    late Ledger result;
    await update(key(space), (snapshot) {
      final current = snapshot == null ? null : Ledger.decode(snapshot);
      if (current?.revision != expectedRevision) throw const RevisionConflict();
      result = Ledger.fromJson({
        ...draft.data,
        'revision': (expectedRevision ?? -1) + 1,
      });
      return result.encode();
    });
    return result;
  }

  Future<Ledger> restore(
    Space space,
    Ledger backup, {
    required String? expectedSnapshot,
  }) async {
    late Ledger result;
    await update(key(space), (current) {
      if (current != expectedSnapshot) throw const RevisionConflict();
      var revision = -1;
      if (current != null) {
        try {
          revision = Ledger.decode(current).revision;
        } on FormatException {
          // A validated backup can recover a corrupt snapshot.
        }
      }
      result = Ledger.fromJson({...backup.data, 'revision': revision + 1});
      return result.encode();
    });
    return result;
  }

  static const motionKey = 'conta-a-dois:motion';
  Future<bool> reducedMotion() async => await read(motionKey) == 'reduced';
  Future<void> setReducedMotion(bool reduced) =>
      update(motionKey, (_) => reduced ? 'reduced' : 'full');
}

LedgerStore openLedgerStore() => platform.openStore();
