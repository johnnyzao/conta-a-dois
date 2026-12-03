import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';

import 'ledger.dart';

Future<Ledger?> pickBackup() async {
  final file = await FilePicker.pickFile(
    type: FileType.custom,
    allowedExtensions: ['json'],
  );
  if (file == null) return null;
  final text = utf8.decode(await file.readAsBytes());
  return Ledger.decode(text.replaceFirst('\uFEFF', ''));
}

Future<Uri?> exportFile(String name, String text, String mime) =>
    FilePicker.saveFile(
      fileName: name,
      bytes: Uint8List.fromList(utf8.encode(text)),
      mimeType: mime,
    );

String errorMessage(Object error) =>
    error is FormatException ? error.message : error.toString();
