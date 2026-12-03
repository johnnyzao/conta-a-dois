part of 'ledger.dart';

const _collections = {
  'incomes': 20000,
  'expenses': 20000,
  'series': 2000,
  'payments': 50000,
  'transfers': 20000,
  'cards': 100,
  'goals': 100,
  'plans': 24000,
  'contributions': 20000,
  'projects': 100,
};

final monthPattern = RegExp(r'^20\d{2}-(0[1-9]|1[0-2])$');
final _datePattern = RegExp(r'^20\d{2}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$');
final _bankReferencePattern = RegExp(r'^santander:[a-f0-9]{64}$');

bool validDate(String value) {
  final date = DateTime.tryParse(value);
  return _datePattern.hasMatch(value) && date != null && dateIso(date) == value;
}

bool validMonth(String value) => monthPattern.hasMatch(value);

Never _invalid(String field) =>
    throw FormatException('Campo inválido na casa ou no backup: $field.');

RowData _map(Object? value, String field) =>
    value is RowData ? value : _invalid(field);
List _list(Object? value, String field, int max) =>
    value is List && value.length <= max ? value : _invalid(field);
Object _checked(Object? value, String field, bool Function(Object) check) =>
    value != null && check(value) ? value : _invalid(field);
bool Function(Object) _int(int min, int max) =>
    (v) => v is int && v >= min && v <= max;
bool Function(Object) _option(Iterable<String> options) =>
    (v) => options.contains(v);
bool _name(Object value) =>
    value is String && value.trim().isNotEmpty && value.trim().length <= 120;
bool _id(Object value) =>
    value is String && value.isNotEmpty && value.length <= 100;
bool _date(Object value) => value is String && validDate(value);
bool _month(Object value) => value is String && validMonth(value);
bool _bool(Object value) => value is bool;
bool _string(Object value) => value is String;

final _cents = _int(0, limitCents);
final _positive = _int(1, limitCents);
final _person = _option(people);
final _owner = _option([...people, 'shared']);
final _day = _int(1, 31);

RowData _fields(
  Object? value,
  String label,
  Map<String, bool Function(Object)> required, [
  Map<String, bool Function(Object)> optional = const {},
]) {
  final raw = _map(value, label);
  return {
    for (final entry in required.entries)
      entry.key: _checked(raw[entry.key], entry.key, entry.value),
    for (final entry in optional.entries)
      if (raw.containsKey(entry.key))
        entry.key: _checked(raw[entry.key], entry.key, entry.value),
  };
}

List _pair(Object? value, String field, bool Function(Object) check) {
  final values = _list(value, field, 2);
  if (values.length != 2) _invalid(field);
  return values.map((entry) => _checked(entry, field, check)).toList();
}

RowData _rule(Object? value) {
  final data = _fields(value, 'divisão', {
    'kind': _option(ruleNames.keys),
    'a': _cents,
  });
  if (data['kind'] == 'percent' && data.cents('a') > 10000) {
    _invalid('percentagem');
  }
  return data;
}

RowData _income(Object? value) => _fields(
  value,
  'rendimento',
  {
    'id': _id,
    'description': _name,
    'amount': _positive,
    'person': _person,
    'due': _date,
    'estimated': _bool,
  },
  {'receivedDate': _date, 'seriesId': _id, 'voided': _bool},
)..update('description', (value) => (value as String).trim());

RowData _expense(Object? value) {
  final raw = _map(value, 'despesa');
  return _fields(
      raw,
      'despesa',
      {
        'id': _id,
        'description': _name,
        'amount': _positive,
        'due': _date,
        'category': _name,
        'scope': _option(['personal', 'shared']),
        'owner': _person,
        'estimated': _bool,
      },
      {
        'seriesId': _id,
        'cardId': _id,
        'purchaseId': _id,
        'installment': _string,
        'projectId': _id,
        'voided': _bool,
      },
    )
    ..['description'] = raw.description.trim()
    ..['category'] = raw.str('category').trim()
    ..['rule'] = _rule(raw['rule'])
    ..['shares'] = _pair(raw['shares'], 'responsabilidades', _cents);
}

RowData _row(String key, Object? value) {
  final raw = _map(value, key);
  switch (key) {
    case 'incomes':
      return _income(raw);
    case 'expenses':
      return _expense(raw);
    case 'series':
      final row = _fields(
        raw,
        key,
        {
          'id': _id,
          'type': _option(['income', 'expense']),
          'start': _month,
          'day': _day,
        },
        {
          'end': _month,
          'frequency': _option(['annual']),
        },
      );
      final type = row.str('type');
      if (raw[type] == null) _invalid('série incompleta');
      if (raw.containsKey('income')) row['income'] = _income(raw['income']);
      if (raw.containsKey('expense')) row['expense'] = _expense(raw['expense']);
      return row;
    case 'payments':
      return _fields(
        raw,
        key,
        {
          'id': _id,
          'expenseId': _id,
          'person': _person,
          'amount': _positive,
          'date': _date,
        },
        {
          'groupId': _id,
          'bankReference': (value) =>
              value is String && _bankReferencePattern.hasMatch(value),
        },
      );
    case 'transfers':
      return _fields(raw, key, {
        'id': _id,
        'from': _person,
        'amount': _positive,
        'date': _date,
      });
    case 'cards':
      return _fields(raw, key, {
        'id': _id,
        'name': _name,
        'owner': _owner,
        'limit': _positive,
        'closingDay': _day,
        'dueDay': _day,
      })..['name'] = raw.str('name').trim();
    case 'goals':
      return _fields(raw, key, {
        'id': _id,
        'name': _name,
        'owner': _owner,
        'target': _positive,
        'monthly': _cents,
        'start': _month,
      })..['name'] = raw.str('name').trim();
    case 'plans':
      return _fields(raw, key, {'id': _id, 'goalId': _id, 'month': _month})
        ..['shares'] = _pair(raw['shares'], 'plano mensal', _cents);
    case 'contributions':
      return _fields(raw, key, {
        'id': _id,
        'goalId': _id,
        'person': _person,
        'amount': _positive,
        'date': _date,
      });
    case 'projects':
      return _fields(raw, key, {'id': _id, 'name': _name, 'budget': _positive})
        ..['name'] = raw.str('name').trim();
    default:
      return _invalid(key);
  }
}

RowData _validate(Object? input) {
  final raw = _map(input, 'backup');
  final result = _fields(raw, 'backup', {
    'version': (v) => v == 1,
    'revision': _int(0, 9007199254740991),
    'startMonth': _month,
  });
  final generated = _list(
    raw['generated'],
    'meses',
    240,
  ).map((m) => _checked(m, 'mês', _month) as String).toList();
  if (generated.toSet().length != generated.length) {
    _invalid('meses duplicados');
  }
  result['generated'] = generated;
  final home = _map(raw['household'], 'casa');
  result['household'] =
      _fields(home, 'casa', {'name': _name, 'homeTarget': _int(1, 100)})
        ..['name'] = home.str('name').trim()
        ..['members'] = _pair(
          home['members'],
          'nomes',
          _name,
        ).map((m) => (m as String).trim()).toList()
        ..['opening'] = _pair(
          home['opening'],
          'saldo inicial',
          _int(-limitCents, limitCents),
        )
        ..['rule'] = _rule(home['rule']);
  for (final entry in _collections.entries) {
    final rows = _list(
      raw[entry.key],
      entry.key,
      entry.value,
    ).map((item) => _row(entry.key, item)).toList();
    if (rows.map((row) => row.id).toSet().length != rows.length) {
      throw const FormatException('O ficheiro contém registos duplicados.');
    }
    result[entry.key] = rows;
  }
  final ledger = Ledger._(result);
  Set<String> ids(String key) => ledger.rows(key).map((r) => r.id).toSet();
  final expenseIds = ids('expenses');
  final cards = ids('cards');
  final projects = ids('projects');
  final goals = ids('goals');
  final paidByExpense = <String, int>{};
  final bankReferences = <String>{};
  for (final p in ledger.rows('payments')) {
    final id = p.str('expenseId');
    if (!expenseIds.contains(id)) _invalid('pagamento sem despesa');
    final bankReference = p.optional('bankReference');
    if (bankReference != null && !bankReferences.add(bankReference)) {
      _invalid('movimento bancário duplicado');
    }
    paidByExpense.update(
      id,
      (paid) => paid + p.amount,
      ifAbsent: () => p.amount,
    );
  }
  for (final e in ledger.rows('expenses')) {
    if (e.shares.forView('joint') != e.amount ||
        (e['scope'] == 'personal' &&
            e.shares.forPerson(e.str('owner')) != e.amount)) {
      _invalid('responsabilidades inconsistentes');
    }
    if (e['cardId'] != null && !cards.contains(e['cardId'])) {
      _invalid('cartão em falta');
    }
    if (e['projectId'] != null && !projects.contains(e['projectId'])) {
      _invalid('projeto em falta');
    }
    final paid = paidByExpense[e.id] ?? 0;
    if (paid > e.amount || (e.flag('voided') && paid > 0)) {
      _invalid('pagamento incompatível');
    }
  }
  for (final p
      in ledger.rows('plans').followedBy(ledger.rows('contributions'))) {
    if (!goals.contains(p['goalId'])) _invalid('objetivo em falta');
  }
  final occurrences = <(String, String)>{};
  for (final e in ledger.rows('incomes').followedBy(ledger.rows('expenses'))) {
    final series = e.optional('seriesId');
    if (series != null && !occurrences.add((series, yearMonth(e.due)))) {
      _invalid('ocorrências recorrentes duplicadas');
    }
  }
  final plans = ledger.rows('plans');
  if (plans.map((p) => (p['goalId'], p['month'])).toSet().length !=
      plans.length) {
    _invalid('planos duplicados');
  }
  return result;
}
