import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
void main(){testWidgets('Export the exact Flutter reference masks for the migrated Kanji bank',(tester)async{
 await tester.runAsync(()async{
  final font=FontLoader('NotoSansJP')..addFont(rootBundle.load('assets/fonts/Noto_Sans_JP/static/NotoSansJP-Regular.ttf'));await font.load();
  final bank=jsonDecode(File('../../packages/shared/src/data/questions.json').readAsStringSync()) as List;
  final result=<String,dynamic>{};
  for(final question in bank.where((q)=>q['type']=='kanjiWriting')){
   final kanji=question['kanji'] as String;
   final recorder=ui.PictureRecorder(),canvas=Canvas(recorder);canvas.drawColor(Colors.white,BlendMode.src);
   final painter=TextPainter(text:TextSpan(text:kanji,style:const TextStyle(fontFamily:'NotoSansJP',fontSize:72,color:Colors.black)),textDirection:TextDirection.ltr)..layout();
   painter.paint(canvas,Offset((96-painter.width)/2,(96-painter.height)/2));
   final picture=recorder.endRecording(),image=await picture.toImage(96,96),bytes=await image.toByteData();
   result[kanji]=List.generate(96*96,(i)=>bytes!.getUint8(i*4)<100?1:0);image.dispose();picture.dispose();
  }
  File('../../packages/shared/src/data/flutter-kanji-masks.json').writeAsStringSync(jsonEncode(result));
 });
});}
