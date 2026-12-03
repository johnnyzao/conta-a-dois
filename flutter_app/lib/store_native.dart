import 'package:sqflite/sqflite.dart';

import 'store.dart';

LedgerStore openStore() => _SqliteStore();

class _SqliteStore extends LedgerStore {
  late final Future<Database> _database = _open();

  Future<Database> _open() async => openDatabase(
    '${await getDatabasesPath()}/conta-a-dois.db',
    version: 1,
    onCreate: (db, _) => db.execute(
      'CREATE TABLE snapshots (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
    ),
  );

  Future<String?> _read(DatabaseExecutor db, String key) async {
    final rows = await db.query(
      'snapshots',
      columns: ['value'],
      where: 'key = ?',
      whereArgs: [key],
    );
    return rows.firstOrNull?['value'] as String?;
  }

  @override
  Future<String?> read(String key) async => _read(await _database, key);

  @override
  Future<void> update(String key, String Function(String?) apply) async {
    await (await _database).transaction((db) async {
      final value = apply(await _read(db, key));
      await db.insert('snapshots', {
        'key': key,
        'value': value,
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    });
  }
}
