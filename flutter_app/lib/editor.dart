import 'package:material_ui/material_ui.dart';

import 'design.dart';
import 'exchange.dart';
import 'ledger.dart';

enum FieldKind { text, money, number, date, month, choice, toggle }

typedef FormData = Map<String, String>;

class Field {
  const Field(
    this.key,
    this.label,
    this.initial, {
    this.kind = FieldKind.text,
    this.choices = const {},
    this.when,
    this.hint,
  });
  final String key, label, initial;
  final FieldKind kind;
  final Map<String, String> choices;
  final bool Function(FormData)? when;
  final String? hint;
}

Future<void> openEditor(
  BuildContext context, {
  required String title,
  String? detail,
  String submit = 'Guardar',
  required List<Field> fields,
  required Future<void> Function(FormData) save,
}) async {
  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (context) => _Editor(
      title: title,
      detail: detail,
      submit: submit,
      fields: fields,
      save: save,
    ),
  );
}

class _Editor extends StatefulWidget {
  const _Editor({
    required this.title,
    this.detail,
    required this.submit,
    required this.fields,
    required this.save,
  });
  final String title, submit;
  final String? detail;
  final List<Field> fields;
  final Future<void> Function(FormData) save;
  @override
  State<_Editor> createState() => _EditorState();
}

class _EditorState extends State<_Editor> {
  late final FormData values = {
    for (final field in widget.fields) field.key: field.initial,
  };
  final _key = GlobalKey<FormState>();
  final _controllers = <String, TextEditingController>{};
  String? _error;
  bool _saving = false;

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_saving || !_key.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.save(Map.of(values));
      if (mounted) Navigator.pop(context);
    } catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = errorMessage(error);
        });
      }
    }
  }

  Widget _field(Field field) {
    if (field.kind == FieldKind.toggle) {
      return SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(field.label),
        subtitle: field.hint == null ? null : Text(field.hint!),
        value: values[field.key] == 'true',
        onChanged: _saving
            ? null
            : (value) => setState(() => values[field.key] = '$value'),
      );
    }
    if (field.kind == FieldKind.choice) {
      return DropdownButtonFormField<String>(
        initialValue: values[field.key],
        isExpanded: true,
        dropdownColor: raised,
        decoration: InputDecoration(
          labelText: field.label,
          helperText: field.hint,
        ),
        items: [
          for (final entry in field.choices.entries)
            DropdownMenuItem(
              value: entry.key,
              child: Text(entry.value, overflow: TextOverflow.ellipsis),
            ),
        ],
        onChanged: _saving
            ? null
            : (value) {
                if (value != null) setState(() => values[field.key] = value);
              },
      );
    }
    final controller = _controllers.putIfAbsent(
      field.key,
      () => TextEditingController(
        text: field.kind == FieldKind.date
            ? dateLabel(field.initial)
            : values[field.key],
      ),
    );
    return TextFormField(
      controller: controller,
      enabled: !_saving,
      keyboardType: switch (field.kind) {
        FieldKind.money => const TextInputType.numberWithOptions(
          decimal: true,
          signed: true,
        ),
        FieldKind.number => TextInputType.number,
        FieldKind.date || FieldKind.month => TextInputType.datetime,
        _ => TextInputType.text,
      },
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: field.label,
        helperText: field.hint,
        hintText: switch (field.kind) {
          FieldKind.date => 'DD/MM/AAAA',
          FieldKind.month => 'AAAA-MM',
          _ => null,
        },
        suffixIcon: field.kind != FieldKind.date
            ? null
            : IconButton(
                tooltip: 'Escolher data',
                onPressed: _saving
                    ? null
                    : () async {
                        final selected = await showDatePicker(
                          context: context,
                          initialDate: validDate(_isoDate(controller.text))
                              ? DateTime.parse(_isoDate(controller.text))
                              : DateTime.now(),
                          firstDate: DateTime(2000),
                          lastDate: DateTime(2099, 12, 31),
                        );
                        if (selected == null || !mounted) return;
                        final iso = dateIso(selected);
                        values[field.key] = iso;
                        controller.text = dateLabel(iso);
                      },
                icon: const Icon(Icons.calendar_month_outlined),
              ),
      ),
      onChanged: (value) => values[field.key] = field.kind == FieldKind.date
          ? _isoDate(value.trim())
          : value.trim(),
      validator: (value) {
        final text = (value ?? '').trim();
        if (text.isEmpty) return 'Preenche este campo.';
        switch (field.kind) {
          case FieldKind.date:
            if (!validDate(_isoDate(text))) return 'Indica uma data válida.';
          case FieldKind.month:
            if (!validMonth(text)) return 'Indica um mês no formato AAAA-MM.';
          case FieldKind.number:
            if (int.tryParse(text) == null) return 'Indica um número inteiro.';
          case FieldKind.money:
            try {
              parseMoney(text, allowNegative: true);
            } on FormatException catch (error) {
              return error.message;
            }
          default:
        }
        return null;
      },
    );
  }

  String _isoDate(String date) =>
      date.contains('/') ? date.split('/').reversed.join('-') : date;

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_saving,
    child: AlertDialog(
      backgroundColor: panelColor,
      constraints: const BoxConstraints(maxWidth: 520),
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
      title: Text(widget.title),
      scrollable: true,
      content: SizedBox(
        width: 470,
        child: Form(
          key: _key,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (widget.detail != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 15),
                  child: Text(
                    widget.detail!,
                    style: const TextStyle(color: muted),
                  ),
                ),
              for (final field in widget.fields)
                if (field.when?.call(values) ?? true)
                  Padding(
                    key: ValueKey(field.key),
                    padding: const EdgeInsets.only(bottom: 10),
                    child: _field(field),
                  ),
              if (_error != null)
                Semantics(
                  liveRegion: true,
                  child: Text(_error!, style: const TextStyle(color: rose)),
                ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.pop(context),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'A guardar…' : widget.submit),
        ),
      ],
    ),
  );
}

String valueOf(FormData fields, String key) => fields[key]!;
bool checked(FormData fields, String key) => fields[key] == 'true';
int euros(FormData fields, [String key = 'amount']) =>
    parseMoney(valueOf(fields, key));
int integer(FormData fields, String key) => int.parse(valueOf(fields, key));
Field textField(String key, String label, [String initial = '']) =>
    Field(key, label, initial);
Field amountField(
  String key,
  String label,
  int? initial, {
  bool Function(FormData)? when,
}) => Field(
  key,
  label,
  initial == null ? '' : moneyInput(initial),
  kind: FieldKind.money,
  when: when,
);
Field numberField(String key, String label, int initial) =>
    Field(key, label, '$initial', kind: FieldKind.number);
Field dateField(
  String key,
  String label,
  String initial, {
  bool Function(FormData)? when,
}) => Field(key, label, initial, kind: FieldKind.date, when: when);
Field toggleField(
  String key,
  String label, {
  bool initial = false,
  String? hint,
}) => Field(key, label, '$initial', kind: FieldKind.toggle, hint: hint);
Field choiceField(
  String key,
  String label,
  Map<String, String> choices,
  String initial, {
  bool Function(FormData)? when,
}) => Field(
  key,
  label,
  initial,
  kind: FieldKind.choice,
  choices: choices,
  when: when,
);

List<Field> splitFields(
  Ledger s,
  RowData rule, {
  bool general = false,
  bool Function(FormData)? when,
}) => [
  choiceField(
    'rule',
    general ? 'Regra geral de divisão' : 'Divisão',
    {...ruleNames}..removeWhere(
      (key, _) => general && key == 'fixed' && rule['kind'] != 'fixed',
    ),
    rule.str('kind'),
    when: when,
  ),
  amountField(
    'shareA',
    'Percentagem de ${s.members.first} (%)',
    rule['kind'] == 'percent' ? rule.cents('a') : 5000,
    when: (v) => (when?.call(v) ?? true) && v['rule'] == 'percent',
  ),
  if (!general)
    amountField(
      'fixedA',
      'Montante de ${s.members.first} (€)',
      rule['kind'] == 'fixed' ? rule.cents('a') : 0,
      when: (v) => (when?.call(v) ?? true) && v['rule'] == 'fixed',
    ),
];

RowData readRule(FormData fields) => switch (fields['rule']) {
  'percent' => splitRule('percent', euros(fields, 'shareA')),
  'fixed' => splitRule('fixed', euros(fields, 'fixedA')),
  final String kind => splitRule(kind),
  _ => splitRule('income'),
};
