# Chapter 1 — Variables and Data Types
## المتغيرات وأنواع البيانات

### Variables | المتغيرات

[def] A variable is a ==name that refers to a value==: age = 20.
ع: المتغير اسم يشير إلى قيمة، مثل age = 20.

[must] In Python, one ==equals sign== assigns a value; ==two equals signs== compare values.
ع: في Python علامة = واحدة للإسناد، وعلامتان للمقارنة. تخيّل المتغير ملصقًا على صندوق، ويمكن نقل الملصق إلى صندوق آخر.

### Basic Types | الأنواع الأساسية

[def] ==int==: whole numbers. ==float==: decimal numbers.
ع: النوع int للأعداد الصحيحة، وfloat للأعداد العشرية.

[def] ==str==: text in quotes. ==bool==: True or False.
ع: النوع str للنصوص بين علامتي تنصيص، وbool للقيمتين True وFalse. علامات التنصيص هي ما يفرق بين العدد 5 والنص "5".

### Converting Types | تحويل الأنواع

[must] ==input()== always returns a str.
ع: الدالة input() تعيد نصًا دائمًا.

[ex] int("5") + 2 gives ==7==, but "5" + "2" gives ==52== as text.
ع: بعد التحويل يكون الناتج 7، أما جمع النصين فيعطي النص 52. علامة الجمع بين نصين تعني الوصل، لا الجمع الحسابي.
