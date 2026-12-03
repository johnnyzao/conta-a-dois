import 'package:material_ui/material_ui.dart';

import 'approved_app.dart' if (dart.library.js_interop) 'approved_app_web.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ApprovedApp());
}
