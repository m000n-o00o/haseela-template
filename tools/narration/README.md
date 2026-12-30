# صوت الريلز

الريل يعمل دون صوت، وإذا وُجد ملف صوته ظهر زر الصوت وسار الرسم مع الكلام.

## استخراج النص

```
python tools/narration/extract_text.py
```

يكتب نص كل ريل في `tools/narration/text/`، كل جملة في سطر، وبين الجمل سطر فارغ.

## إضافة الصوت

يُسجَّل النص بأي طريقة، مع وقفة واضحة بين الجمل، ويُحفظ باسم الريل في `reels/audio/`، مثل `DEMO-ch01.mp3` أو `DEMO-ch01.m4a`. ثم تُضبط المدة:

```
python tools/narration/sync_audio.py DEMO-ch01
```

يحتاج هذا الأمر إلى ffmpeg. وإذا ظهرت العبارة `found only ... pauses` فالوقفات بين الجمل قصيرة، وتُطال ويُعاد التسجيل.

## التوليد عبر ElevenLabs

1. يُنشأ مفتاح API في حساب ElevenLabs بصلاحية Text to Speech، ومعها صلاحية User لقراءة الرصيد.
2. يُنشأ الملف `tools/narration/.env` وفيه:
   ```
   ELEVENLABS_API_KEY=المفتاح
   ELEVENLABS_VOICE_ID=رقم الصوت
   ```
   وهذا الملف مستثنى من Git، ولا يُرسل المفتاح إلى أحد.
3. يُشغَّل `python tools/narration/generate_audio.py`، ولمادة واحدة `--course DEMO`، ولريل محدد `--only DEMO-ch01`، ولإعادة التوليد `--force`.

يعرض الأمر عدد الحروف والرصيد المتبقي، ويطلب التأكيد قبل البدء.
