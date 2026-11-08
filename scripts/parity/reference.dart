import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'file:///C:/GR1/learn_jp/lib/models/school_progress.dart';
import 'file:///C:/GR1/learn_jp/lib/utils/string_distance.dart';

void main() {
  final target = Directory('packages/shared/src/data');
  target.createSync(recursive: true);
  final random = Random(12);
  File('${target.path}/dart-random-12.json').writeAsStringSync(jsonEncode(
    List.generate(4096, (_) => random.nextDouble()),
  ));
  final fixtures = <Map<String, dynamic>>[];
  File('${target.path}/dart-room-random.json').writeAsStringSync(jsonEncode([
    for(var seed=7;seed<=12;seed++) (() {final r=Random(seed);return List.generate(36,(_)=>r.nextDouble());})()
  ]));
  for (final target in [3, 4, 8]) {
    for (var correct = 0; correct <= target; correct++) {
      final state = SchoolProgress();
      final session = StudySession(target: target);
      for (var i = 0; i < target; i++) session.answer(i < correct);
      final rewards = List.generate(3, (_) {
        final r = state.finish('runner', 1, session, DateTime(2026, 11, 8));
        return {'gold': r.gold, 'wood': r.wood, 'knowledge': r.knowledge};
      });
      fixtures.add({'target': target, 'correct': correct, 'stars': session.stars, 'rewards': rewards});
    }
  }
  File('tests/fixtures/flutter-domain.json').createSync(recursive: true);
  File('tests/fixtures/flutter-domain.json').writeAsStringSync(jsonEncode({
    'rewards': fixtures,
    'distance': [
      for (final pair in [['ありがとう', 'ありがと'], ['猫', '犬'], ['𠮷野', '吉野'], ['abc','acb']])
        {'a': pair[0], 'b': pair[1], 'value': levenshteinDistance(pair[0], pair[1])}
    ]
  }));
}
