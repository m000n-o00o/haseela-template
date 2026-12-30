# Chapter 2 — Conditions and Loops
## الشروط والتكرار

### if, elif, else | الجمل الشرطية

[def] An if statement runs code ==only when a condition is True==.
ع: تنفذ if الكود إذا كان الشرط صحيحًا فقط.

[must] Python uses ==indentation== to mark the block.
ع: تحدد Python أسطر الكتلة بالمسافة البادئة. أول شرط صحيح يُنفَّذ، وتُترك بقية الشروط.

### for Loops | حلقة for

[def] A for loop repeats code ==for each item== in a sequence.
ع: تكرر for الكود لكل عنصر في السلسلة.

[ex] range(3) gives ==0, 1, 2==: three values, without 3.
ع: تعطي range(3) القيم 0 و1 و2، ولا تشمل 3. العدّ يبدأ من الصفر، ولذلك آخر قيمة أقل من الرقم المكتوب بواحد.

### while Loops | حلقة while

[def] A while loop repeats ==as long as== its condition is True.
ع: تتكرر while ما دام الشرط صحيحًا.

[warn] If the condition never becomes False, the loop is ==infinite==.
ع: إذا لم يصبح الشرط خاطئًا أبدًا كانت الحلقة لا نهائية. تأكد أن شيئًا داخل الحلقة يغيّر قيمة الشرط.
