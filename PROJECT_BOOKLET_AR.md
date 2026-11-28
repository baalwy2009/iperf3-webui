# كتيب مشروع iPerf3-WebUI

دليل تقني وتشغيلي مفصّل مبني على فحص النسخة الحالية من المستودع.

- **الإصدار المعلن في الواجهة:** `v1.4.0.1`
- **التقنيات الأساسية:** Python وFlask وJavaScript خام وiPerf3.
- **الترخيص:** MIT مع اشتراط نسب العمل إلى المؤلف.
- **طبيعة التخزين:** في الذاكرة فقط؛ لا توجد قاعدة بيانات.

> **حالة التشغيل:** تم إصلاح تكرار المسارات، واستجابة Stop، وربط حقول الواجهة، وقراءة الإصدار على Windows، وإضافة اختيار عنوان الاستماع ومنفذ خادم iPerf3. أصبح `run.py` يشغّل واجهة الويب وخادم iPerf3 معًا بأمر واحد عبر الأنظمة، مع إبقاء التحكم بالخادم والاختبارات من المتصفح. كما أصبح صندوق Output يعرض أسطر iPerf3 الأصلية مرتبة بدل عرض قيم السرعة كأرقام منفصلة، وأصبح عدد التدفقات الافتراضي `1`، وتظهر الآن في الواجهة اختبارات السيرفر التي يبدأها جهاز عميل خارجي مع تحديث العدّاد والإحصاءات.

## فهرس المحتويات

1. الملخص التنفيذي.
2. نطاق الفحص.
3. الحالة الصحية الحالية.
4. الهدف وما يقيسه المشروع.
5. البنية والمعمارية.
6. التقنيات المستخدمة.
7. خريطة الملفات.
8. الخادم الخلفي بالتفصيل.
9. الواجهة الأمامية بالتفصيل.
10. الإعدادات والثيمات.
11. التثبيت والتشغيل.
12. مرجع HTTP وSSE.
13. سيناريوهات الاستخدام.
14. الأمان والخصوصية.
15. الأداء والموثوقية.
16. خطة الاختبار.
17. أولويات الصيانة.
18. مسرد المصطلحات.
19. الخلاصة.

---

## 1. الملخص التنفيذي

`iPerf3-WebUI` غلاف ويب حول أداة سطر الأوامر `iperf3`. يسمح للمستخدم باختيار الخادم الهدف والبروتوكول واتجاه الاختبار وعدد التدفقات ووحدة القياس، ثم يشغّل iPerf3 على الجهاز الذي يعمل عليه Flask ويعرض النتائج مباشرة في المتصفح.

الوظائف الرئيسية:

- تشغيل اختبارات TCP وUDP.
- اختيار Upload أو Download.
- ضبط عدد التدفقات والمنفذ والهدف.
- عرض السرعة الحالية والمتوسط والأعلى.
- بث النتائج المباشرة باستخدام Server-Sent Events.
- اختيار خادم عام من قائمة CSV خارجية.
- تشغيل وإيقاف خادم iPerf3 محلي.
- تخصيص الألوان والشعارات من `env.yaml`.
- التشغيل محليًا أو داخل Docker/Podman.

المشروع لا يحتاج إلى خط بناء للواجهة، ولا يستخدم React أو Vue، ولا يعتمد على قاعدة بيانات.

---

## 2. نطاق الفحص

تمت مراجعة:

- `app.py` وجميع مساراته.
- `templates/index.html`.
- ملفات `static/js` و`static/styles.css`.
- `env.yaml` و`Containerfile` و`requirements.txt`.
- ملفات تشغيل Windows.
- `README.md` و`LICENSE` و`.gitignore`.
- لقطات الشاشة والشعارات.

تم أيضًا التحقق من البيئة الحالية:

- Python `3.12.10`.
- وجود `iperf3.exe` داخل المشروع.
- إصدار iPerf3 المرفق `3.1.3`.
- نجاح استيراد `app.py` بعد إزالة المسارات المكررة.
- تشغيل الخادم والتحقق من الرابط `http://192.168.10.203:5000/` باستجابة `200 OK`.
- نجاح فحص صياغة Python وJavaScript.
- نجاح اختبار `/` و`/test` و`/network_interfaces` و`/iperf_server_status` و`/iperf_version`.
- نجاح بدء خادم iPerf3 على `0.0.0.0:5201` ثم إيقافه، مع استجابات JSON صحيحة.
- رفض عنوان ربط غير موجود على الجهاز برسالة JSON واضحة.

تم إصلاح المشاكل الوظيفية الأساسية في `app.py` وملفات JavaScript والقالب وCSS، وإضافة توثيق الشبكات متعددة المنافذ.

---

## 3. الحالة الصحية الحالية

### 3.1 مشاكل تم إصلاحها

| المشكلة السابقة | الإصلاح الحالي |
|---|---|
| غياب ربط حقول الاختبار | ربط Target وPort وStreams وBandwidth والبروتوكول والاتجاه والوحدات بحالة JavaScript |
| عدم تطابق الاتجاه الابتدائي | أصبح `state.mode = upload` مطابقًا للزر النشط |
| مسار Stop بلا استجابة | يعيد JSON في جميع الحالات، والإيقاف المتكرر يعيد `200` |
| `/test` بلا قالب | أصبح مسار تشخيص JSON يعيد الحالة والمسارات واسم الجهاز |
| `default_port` غير مُمرّر | يمرر Flask القيمة الافتراضية `5201` إلى القالب |
| عنوان خادم محلي ثابت | يمكن اختيار عنوان واجهة أو `0.0.0.0` وتغيير منفذ الخادم |
| قراءة الإصدار غير متوافقة مع Windows | يشغّل `iperf3 -v` مباشرة ويقرأ السطر الأول في Python |
| تحقق ضعيف من المدخلات | تحقق من البروتوكول والاتجاه والتدفقات والمنفذ والوحدة وعرض النطاق UDP |
| بث قد يبقى مفتوحًا بعد فشل العملية | علم اكتمال العملية ينهي SSE ويرسل `-1` |
| خطر XSS في بطاقة الخادم | استخدام عناصر DOM و`textContent` بدل `innerHTML` |
| محلل CSV بسيط | محلل يدعم الاقتباس والفواصل داخل الحقول وCRLF |
| لون العدّاد الأول | تم استدعاء `getCSSVariable()` بدل تمرير اسم الدالة كنص |
| رابط قائمة الخوادم القديم | تم تحديثه إلى `listed_iperf3_servers.csv` بعد أن أصبح الرابط السابق يعيد `404` |
| خيار `--forceflush` غير مدعوم | أزيل لأن نسخة iPerf3 المرفقة تطبع التعليمات عند استخدامه |

### 3.2 قيود متبقية

- جلسة الاختبار واحدة على مستوى التطبيق، ولا توجد حسابات مستخدمين أو مصادقة.
- لا توجد وظيفة Cancel لإيقاف اختبار قيد التنفيذ.
- بث اختبار العميل ما زال يستخدم قائمة مشتركة مصممة لمستهلك واحد؛ أما بث خادم iPerf3 فيستخدم سجلًا محدود الحجم ومؤشرًا مستقلًا لكل مشاهد، لذلك يمكن فتح أكثر من تبويب دون استهلاك أسطر بعضها بعضًا.
- لا توجد حزمة اختبارات آلية دائمة؛ الاختبارات الحالية تنفيذية عبر Flask test client وفحوص الصياغة.
- Flask ما زال يستخدم خادم التطوير، والتبعيات غير مثبّتة بالإصدار.
- الاستماع على `0.0.0.0` يعرض الخادم لكل الواجهات؛ يجب تقييد الوصول عبر جدار الحماية أو اختيار عنوان محدد.
- قائمة الخوادم العامة وFlagCDN وGoogle Fonts موارد خارجية قد لا تكون متاحة دائمًا.
- Routing بين subnet مختلفة ليس مسؤولية التطبيق؛ يلزم راوتر أو مسار وجدار حماية يسمح بالمنفذ.

---

## 4. الهدف وما يقيسه المشروع

المشروع يحوّل iPerf3 من أداة نصية إلى واجهة ويب. الجهاز الذي يشغّل Flask هو الجهاز الذي ينفّذ قياس الشبكة، وليس بالضرورة متصفح المستخدم.

إذا كان التطبيق على خادم بعيد، فالقياس يمثل الاتصال بين ذلك الخادم والخادم الهدف.

### ما يعرضه

- السرعة الحالية.
- متوسط العينات المستلمة.
- أعلى قيمة مستلمة.
- حالة الاختبار.
- سجل نصي للقيم.
- Kbps أو Mbps أو Gbps.

### ما لا يعرضه

- Latency.
- Packet Loss.
- Jitter.
- تفاصيل UDP الكاملة.
- نتائج محفوظة بعد تحديث الصفحة.
- تقارير تاريخية أو مقارنات.
- تصدير النتائج.

---

## 5. البنية والمعمارية

```text
Browser
  |
  +-- GET / ------------------> Flask + Jinja --> index.html
  +-- GET /static/... ---------> CSS / JavaScript / Gauge
  |
  +-- POST /run_iperf ---------> Flask validation
  |                                |
  |                                +-- Background thread
  |                                     +-- subprocess: iperf3 -c ...
  |                                          +-- stdout/stderr
  |                                               +-- output_lines
  |
  +-- GET /stream_iperf --------> SSE parser --> numeric events
  |                                               |
  |                                               +-- Gauge + stats
  |
  +-- GET /proxy/iperf3-csv ----> requests ----> External CSV
  |
  +-- POST /start_iperf_server -> subprocess: iperf3 -s -B ...
  |                                +-- stdout/stderr
  |                                     +-- sequenced server log
  +-- GET /stream_iperf_server -> independent SSE cursor
  |                               +-- Output + gauge + stats
  +-- POST /stop_iperf_server --> terminate server
  +-- GET /iperf_server_status-> process status
  |
  +-- GET / -------------------> env.yaml theme + logos
```

### مسار الاختبار

1. يختار المستخدم الإعدادات.
2. يضغط Run Speed Test.
3. يرسل `runTest.js` طلب `POST /run_iperf`.
4. يتحقق Flask من بعض الحقول.
5. ينشئ Flask خيطًا لتشغيل iPerf3.
6. تُقرأ مخرجات iPerf3 سطرًا بسطر.
7. تُضاف الأسطر إلى `output_lines`.
8. يفتح المتصفح `EventSource` مع `/stream_iperf`.
9. يرسل المسار الأسطر الخام عبر حدث SSE باسم `line`، وقيم السرعة عبر أحداث `data`.
10. تعرض الواجهة سجل iPerf3 المرتب، وتحدّث العدّاد والإحصاءات من القيم الرقمية.

### مسار اختبار السيرفر من جهة عميل خارجي

1. يبدأ التطبيق خادم iPerf3 ويلتقط `stdout` و`stderr` في خيط قارئ.
2. يفتح المتصفح `/stream_iperf_server?reset=1&units=Mbps` عندما تكون حالة الخادم `running`.
3. عند بدء عميل خارجي اختبارًا، تظهر أسطر `Accepted connection from` والجدول وسطر `receiver` في Output.
4. تتحرك قيمة العدّاد وتتحدث Average وMaximum من القيم الرقمية المستلمة.
5. في الاختبارات متعددة التدفقات تُرسل القيم الرقمية من سطور `[SUM]` فقط لتجنب مضاعفة الإحصاءات، ويمكن إظهار تفاصيل التدفقات بخيار Show stream details.

---

## 6. التقنيات المستخدمة

| المجال | التقنية | الدور |
|---|---|---|
| الخادم | Python | التطبيق وإدارة العمليات |
| إطار الويب | Flask | المسارات والقوالب والاستجابات |
| القوالب | Jinja2 | حقن الثيم والشعارات |
| الإعدادات | PyYAML | قراءة `env.yaml` |
| HTTP الخارجي | requests | جلب قائمة الخوادم |
| الشبكة | psutil | قراءة واجهات IPv4 |
| iPerf3 | subprocess | تشغيل العمليات وقراءة مخرجاتها |
| التزامن | threading | تشغيل اختبار العميل بالخلفية |
| الواجهة | HTML5 وCSS3 | الصفحة والتصميم |
| JavaScript | ES Modules | منطق الواجهة |
| البث | SSE وEventSource | إرسال النتائج تدريجيًا |
| العدّاد | Gauge وCanvas | رسم مؤشر السرعة |
| التغليف | Containerfile | صورة Docker/Podman |
| Windows | Batch | تشغيل التطبيق والخادم |

لا يستخدم المشروع قاعدة بيانات أو Redis أو WebSockets أو إطار JavaScript أمامي أو خادم WSGI إنتاجي.

---

## 7. خريطة الملفات

| الملف | الوظيفة |
|---|---|
| `app.py` | مسارات Flask وتشغيل iPerf3 وتحليل النتائج |
| `run.py` | مشغّل موحّد لواجهة الويب وخادم iPerf3 عبر Windows وLinux وmacOS |
| `templates/index.html` | الصفحة ونموذج الاختبار ونافذة اختيار الخادم |
| `static/styles.css` | التصميم والاستجابة للشاشات |
| `static/js/main.js` | نقطة دخول JavaScript |
| `static/js/state.js` | حالة الاختبار المشتركة |
| `static/js/uiHandlers.js` | ربط الحقول والأزرار وحالة الخادم واختيار عنوان الاستماع |
| `static/js/runTest.js` | بدء الاختبار وقراءة SSE وتحديث الإحصاءات |
| `static/js/csvPicker.js` | جلب الخوادم والبحث والاختيار |
| `static/js/gauge.js` | غلاف مكتبة Gauge |
| `static/js/gauge.min.js` | مكتبة Gauge المصغّرة |
| `static/js/speedometer.js` | عدّاد Canvas بديل غير مستخدم حاليًا |
| `static/js/version.js` | قراءة الإصدار واسم الجهاز |
| `static/js/utils.js` | قراءة متغيرات CSS |
| `env.yaml` | الألوان والشعارات والثيمات الجاهزة |
| `Containerfile` | صورة التطبيق |
| `requirements.txt` | تبعيات Python دون إصدارات مثبّتة |
| `start_webserver.bat` | تشغيل `run.py` على Windows بواجهة تحكم كاملة من المتصفح |
| `start_webserver_hidden.vbs` | تشغيل واجهة الويب وخادم iPerf3 بدون نافذة عند تسجيل الدخول |
| `manage_windows_autostart.ps1` | تفعيل أو تعطيل التشغيل التلقائي مع Windows |
| `start_iperf3_server.bat` | تشغيل أو إيقاف خادم iPerf3 |
| `iperf3.exe` | عميل iPerf3 المرفق |
| `cygwin1.dll` | ملف تشغيل مرافق لنسخة Cygwin |
| `images/` | لقطات الشاشة |
| `static/logos/` | شعارات قابلة للتفعيل |
| `README.md` | دليل المستخدم المختصر |
| `LICENSE` | ترخيص MIT |

---

## 8. الخادم الخلفي بالتفصيل

### 8.1 التشغيل

عند تنفيذ `app.py` مباشرة:

- يستمع Flask على `0.0.0.0`.
- يستخدم المنفذ `5000`.
- يقرأ Debug من `FLASK_DEBUG`.
- يعتبر `true` و`1` و`t` مفعّلة، دون حساسية لحالة الأحرف.
- لا يشغّل خادم iPerf3 تلقائيًا؛ يبقى التحكم به من المتصفح.

التشغيل الموحّد الموصى به:

```bash
python3 run.py
```

أو على Windows:

```powershell
python run.py
```

يبدأ `run.py` واجهة الويب على `0.0.0.0:5000` وخادم iPerf3 على `0.0.0.0:5201`، ويسجّل عملية الخادم داخل حالة `app.py` نفسها. لذلك تعمل أزرار Start وStop وRestart وحالة Running من المتصفح بصفة طبيعية. عند إيقاف `run.py` بمفتاح `Ctrl+C` يتم إيقاف خادم iPerf3 المرتبط به.

خيارات مفيدة:

```bash
python3 run.py --host 0.0.0.0 --web-port 5000 --iperf-bind 192.168.10.203 --iperf-port 5201
python3 run.py --no-iperf-server
```

الخيار `--no-iperf-server` يشغّل واجهة الويب فقط، ويمكن عندها بدء الخادم من المتصفح. المشغّل يستخدم `iperf3.exe` المرفق على Windows، أو ملف `iperf3` المحلي، أو نسخة PATH على Linux وmacOS.

### 8.2 المسارات

| المسار | الطريقة | الوظيفة | الحالة |
|---|---|---|---|
| `/` | GET | الصفحة الرئيسية | موجود |
| `/test` | GET | تشخيص JSON للحالة والمسارات واسم الجهاز | موجود |
| `/proxy/iperf3-csv` | GET | تمرير قائمة الخوادم مع مهلة ومعالجة أخطاء | موجود |
| `/run_iperf` | POST | بدء اختبار العميل مع تحقق صارم | موجود |
| `/stream_iperf` | GET | بث نتائج اختبار العميل وإنهاء مضمون | موجود |
| `/stream_iperf_server` | GET | بث مخرجات خادم iPerf3 مع مؤشر مستقل لكل مشاهد | موجود |
| `/start_iperf_server` | POST | تشغيل خادم محلي على عنوان ومنفذ محددين | موجود |
| `/stop_iperf_server` | POST | إيقاف الخادم وإرجاع JSON | موجود |
| `/iperf_server_status` | GET | حالة الخادم وعنوانه ومنفذه | موجود |
| `/network_interfaces` | GET | واجهات IPv4 | موجود |
| `/iperf_version` | GET | الإصدار واسم الجهاز | متوافق مع Windows |

### 8.3 الصفحة الرئيسية

تقرأ `index()` ملف `env.yaml` من مسار المشروع في كل طلب وتستخرج `logos` و`theme` و`default_target` و`default_port`. القيمة الافتراضية للمنفذ `5201`.

### 8.4 مسار `/run_iperf`

الحقول:

| الحقل | الافتراضي | ملاحظات |
|---|---|---|
| `protocol` | لا يوجد | يجب `tcp` أو `udp` |
| `mode` | لا يوجد | يجب `upload` أو `download` |
| `streams` | `1` | عدد صحيح بين `1` و`128` |
| `target` | فارغ | مطلوب، ويمكن أن يكون IP أو اسم مضيف |
| `bandwidth` | `"0"` | لـ UDP؛ قيمة مثل `10M` أو `1G`، أو `0` للحد الأقصى |
| `port` | `5201` | عدد صحيح بين `1` و`65535` |
| `units` | `Mbps` | يقبل `Kbps` و`Mbps` و`Gbps` وأسماء `Kbits` و`Mbits` و`Gbits` |

يرفض المسار JSON الغائب أو غير الصالح، والمدخلات خارج النطاق، والاختبار المتزامن. إذا فشل `Popen` تُعاد رسالة JSON بدل خيط صامت.

ينشئ المسار عملية iPerf3 وخيط قارئ، ويدمج `stderr` مع `stdout`، ويضيف كل سطر إلى `output_lines`. عند انتهاء العملية يُضبط `test_done` لإنهاء SSE.

### 8.5 تحليل النتائج

التعبير النمطي:

```text
(\d+\.\d+|\d+)\s*(K|M|G)bits/sec
```

أمثلة:

```text
12.5 Mbits/sec
980 Kbits/sec
1.2 Gbits/sec
```

التحويل عشري:

- `1 Kbps = 1,000 bps`
- `1 Mbps = 1,000,000 bps`
- `1 Gbps = 1,000,000,000 bps`
- `1 Gbps = 1000 Mbps` وليست `1024 Mbps`.

تُرسل كل سطر خام عبر حدث `line`. إذا احتوى السطر على قيمة سرعة، تُرسل أيضًا قيمة رقمية محوّلة بالوحدة المختارة لتحديث العدّاد والإحصاءات. في الاختبار متعدد التدفقات تُرسل القيم الرقمية من سطور `[SUM]` فقط، بينما تبقى أسطر التدفقات الفردية متاحة للعرض عند تفعيل تفاصيل التدفقات.

### 8.6 مسار `/stream_iperf`

يعيد `text/event-stream` ويستهلك الأسطر من `output_lines`. تُرسل الأسطر الخام في أحداث مسماة، بينما تبقى القيم الرقمية في أحداث `data` الافتراضية.

مثال:

```text
event: line
data: [ ID] Interval           Transfer     Bitrate

event: line
data: [  5]   0.00-1.00   sec  1.00 MBytes  8.38 Mbits/sec

data: 8.38

event: line
data: [SUM]   0.00-1.00   sec  8.50 MBytes  71.2 Mbits/sec

data: 71.2

event: line
data: iperf Done.

data: -1
```

الدلالة:

- حدث `line`: سطر أصلي من iPerf3، ويُعرض في صندوق Output.
- `data: -1`: انتهاء البث.
- عدد غير سالب في `data`: سرعة بالوحدة المختارة، يُستخدم للعدّاد والإحصاءات.
- `0`: سرعة صفرية أو قيمة محوّلة صغيرة.

ينتهي البث عند وصول `test_done` بعد تصريف كل الأسطر، ثم يرسل `data: -1`. لذلك لا يعود البث معلقًا إذا انتهت العملية بخطأ. تبقى الحالة مشتركة ومصممة لمستهلك واحد.

### 8.6.1 مسار `/stream_iperf_server`

يعيد `text/event-stream` لمخرجات خادم iPerf3 المحلي. يحتفظ الخادم بسجل مرقّم محدود الحجم، ولكل اتصال SSE مؤشر خاص به؛ لذلك لا يحذف مشاهد واحد أسطر المشاهدين الآخرين. المعامل `reset=1` يبدأ المؤشر من نهاية السجل الحالي دون مسحه، و`units` يحدد وحدة القيم الرقمية. يرسل المسار تعليق `: connected` فور الاتصال لتصريف ترويسات HTTP، ثم أحداث `line` والأحداث الرقمية، وينهي البث بقيمة `-1` عند توقف الخادم.

### 8.7 الإحصاءات

الخادم لا يحسب المتوسط أو الأعلى. تقوم الواجهة بجمع القيم الرقمية المستلمة. قد تتضمن الأصفار أو القيم المكررة، لذلك النتائج مؤشرات تقريبية وليست تقرير iPerf3 النهائي الدقيق.

### 8.8 التحكم بالخادم المحلي

يبدأ المسار الأمر:

```text
iperf3 -s -B <bind_address> -p <port>
```

القيم الافتراضية: `0.0.0.0` و`5201`. يمكن اختيار عنوان واجهة محلي من القائمة. إذا كان العنوان محددًا وغير موجود على الجهاز يعيد المسار `400` مع العناوين المتاحة. تُقرأ مخرجات الخادم عبر `PIPE` بدل `DEVNULL`، وتُضاف إلى سجل مرقّم يبثه `/stream_iperf_server` إلى الواجهة.

الإيقاف الآمن عند التكرار: يعيد `200` سواء كان الخادم يعمل أو متوقفًا. يستخدم `terminate()` ثم مهلة خمس ثوانٍ، وبعدها `kill()` إذا لزم. الحالة تتضمن `running` و`bind_address` و`port` و`executable`.

إعادة التشغيل من الواجهة: Stop ثم انتظار 300 مللي ثانية ثم Start بالعنوان والمنفذ المختارين.

> `0.0.0.0` يعني جميع واجهات IPv4، لكنه لا ينشئ توجيهًا بين الشبكات. للاتصال من `192.168.105.0/24` يجب أن يكون للكمبيوتر عنوان قابل للوصول في تلك الشبكة أو أن يوفر راوتر مسارًا، وأن يُسمح بالمنفذ في جدار الحماية.

### 8.9 واجهات الشبكة

يعيد المسار اسم الواجهة وعناوين IPv4 وأقنعة الشبكة و`isup`. لا يعيد IPv6، وقد تم إصلاح تكرار تعريفه.

### 8.10 الإصدار

يشغّل المسار `iperf3 -v` مباشرة باستخدام قائمة وسائط و`subprocess.run`، ثم يقرأ السطر الأول من `stdout` أو `stderr` في Python. يضيف اسم الجهاز باستخدام `socket.gethostname()`. لا يعتمد على `head` أو `shell=True`، لذلك يعمل على Windows وLinux.

### 8.11 الحالة العامة

المتغيرات الأساسية:

- `output_lines`
- `streams`
- `selected_unit`
- `iperf_process` و`iperf_server_bind` و`iperf_server_port`
- `test_process` و`test_done`

توجد أقفال `test_lock` و`iperf_server_lock` لمنع بدء اختبارين أو خادمين في الوقت نفسه. لا تزال الحالة مشتركة بين جميع المستخدمين، ولا توجد جلسات أو طوابير مستقلة.

---

## 9. الواجهة الأمامية بالتفصيل

### 9.1 نقطة الدخول

`main.js` يستورد:

- `uiHandlers.js`
- `version.js`
- `runTest.js`
- `initializeCSVPicker`
- `initGauge`

ثم يهيّئ منتقي الخوادم والعدّاد عند `DOMContentLoaded`.

### 9.2 الحالة الابتدائية

| الخاصية | القيمة |
|---|---|
| `ip` | فارغ |
| `port` | `5201` |
| `streams` | `8` |
| `bandwidth` | `0` |
| `protocol` | `tcp` |
| `mode` | `upload` |
| `units` | `Mbps` |
| `serverBind` | `0.0.0.0` |
| `serverPort` | `5201` |
| `speedtest_state` | `READY` |
| `bandwidthSum` | `0` |
| `bandwidthCount` | `0` |
| `maxBandwidth` | `0` |

تستخدم `resetStats()` قبل كل اختبار لتصفير المجموع والعدد والأعلى.

### 9.3 ربط عناصر التحكم

`uiHandlers.js` يربط الآن:

- `target` و`port` و`streams` و`bandwidth` بحالة JavaScript.
- `tcpBtn` و`udpBtn`، مع إظهار Bandwidth لـ UDP فقط.
- `uploadBtn` و`downloadBtn`.
- أزرار `Kbits` و`Mbits` و`Gbits` مع تحويلها إلى `Kbps` و`Mbps` و`Gbps`.
- `serverBind` و`serverPort` لبدء الخادم أو إعادة تشغيله.
- Start وStop وRestart مع قراءة JSON والتحقق من نجاح الطلب.
- تحديث حالة الخادم عند التحميل وكل خمس ثوانٍ.
- تحميل عناوين IPv4 من `/network_interfaces` وحفظ العنوان المختار في `localStorage` عند توفره.
- عند تشغيل المشغّل بعنوان أو منفذ مخصص، تُزامن الواجهة حقول Listen Address وServer Port مع الحالة الفعلية قبل تفعيل Restart.

### 9.4 تشغيل الاختبار

`runTest.js`:

1. يتحقق من Target والمنفذ وعدد التدفقات.
2. يصفّر إحصاءات المتصفح باستخدام `resetStats()`.
3. يعيد تهيئة العدّاد ويعطّل زر Run أثناء الاختبار.
4. يرسل JSON إلى `/run_iperf`.
5. يفتح `EventSource` ويغلق أي اتصال سابق.
6. يحدّث العدّاد والإحصاءات والسجل.
7. يعرض الأخطاء النصية القادمة من iPerf3.
8. عند وصول `-1` يعيد تفعيل الزر ويعرض المتوسط والأعلى.
9. عند انقطاع البث يعرض حالة Error بدل ادعاء النجاح.

### 9.5 منتقي الخوادم

المصدر:

```text
https://export.iperf3serverlist.net/listed_iperf3_servers.csv
```

التدفق: طلب `/proxy/iperf3-csv`، ثم Flask يجلبه بمهلة 15 ثانية، ثم يحلله JavaScript بمحلل CSV يدعم الاقتباس والفواصل والاقتباس المزدوج وCRLF، ويعرض جدولًا قابلًا للبحث.

عند اختيار صف:

- يُقرأ `IP/HOST`.
- يُقرأ `PORT` ويُختار أول منفذ إذا كان نطاقًا.
- تُبنى بطاقة الخادم بعناصر DOM و`textContent`، مع صورة علم فقط إذا كان رمز الدولة حرفين صالحين.
- يمكن إغلاق النافذة بزر Escape أو بالنقر على الخلفية.

الحدود المتبقية:

- القائمة مصدر خارجي وقد تكون غير متاحة.
- صور الأعلام تُحمّل من FlagCDN.
- لا يوجد تحقق شبكي من أن الخادم المختار ما زال يعمل.

### 9.6 العدّاد

`gauge.js` يستخدم مكتبة `Gauge`:

- يبدأ من `0`.
- الحد الأقصى الابتدائي `10`.
- يغيّر النطاق تلقائيًا.
- يولد علامات مناسبة.
- يقرأ الألوان من CSS باستخدام `getCSSVariable()` للألوان الثلاثة.
- يعرض الرقم بخانتين عشريتين.
- يتجاهل القيم غير الرقمية أو السالبة قبل التحديث.

`speedometer.js` تنفيذ Canvas بديل لكنه غير مستورد حاليًا.

### 9.7 الإصدار والتصميم

`version.js` يستدعي `/iperf_version`، ويتحقق من نجاح الاستجابة، ويعرض رسالة الخطأ القادمة من الخادم عند الفشل.

التصميم:

- عمودان على الشاشات الكبيرة.
- عمود واحد تحت `1024px`.
- الإحصاءات عمودية تحت `768px`.
- أزرار الخادم أصبحت عمودية على الهاتف.
- تنسيقات مخصصة لحالات Start وStop وRestart والحالة المعطلة.
- نافذة منبثقة لاختيار الخادم.

توجد موارد خارجية: Google Fonts وGitHub Shields وFlagCDN وقائمة الخوادم.

### 9.8 لقطات مرجعية

![واجهة سطح المكتب](images/ipg1.PNG)

![واجهة شاشة ضيقة](images/ipg2.PNG)

اللقطتان تعرضان إصدارًا أقدم `v1.3.0.4`، بينما القالب الحالي يعرض `v1.4.0.1`.

---

## 10. الإعدادات والثيمات

### 10.1 بنية `env.yaml`

```yaml
logos:
  # - static/logos/logo1.png

theme:
  primary: "#00b5f7"
  secondary: "#323643"
  background: "#181b20"
  text: "#f5f5f7"
  card_bg: "rgba(50, 54, 67, 0.4)"
  card_border: "rgba(255, 255, 255, 0.1)"
  input_bg: "rgba(255, 255, 255, 0.08)"
  hover_bg: "rgba(255, 255, 255, 0.12)"
  speedometer_gradient_1: "#323643"
  speedometer_gradient_2: "#00b5f7"
  speedometer_gradient_3: "#8beaff"
```

الثيم الفعّال هو **OOKLA BLUE Dark**. الشعارات فارغة افتراضيًا.

### 10.2 مفاتيح الثيم

| المفتاح | الاستخدام |
|---|---|
| `primary` | اللون الأساسي |
| `secondary` | اللون الثانوي |
| `background` | خلفية الصفحة |
| `text` | لون النص |
| `card_bg` | خلفية البطاقات |
| `card_border` | حدود البطاقات |
| `input_bg` | خلفية الحقول |
| `hover_bg` | خلفية المرور |
| `speedometer_gradient_1` | بداية تدرّج العدّاد |
| `speedometer_gradient_2` | منتصف التدرّج والمؤشر |
| `speedometer_gradient_3` | نهاية التدرّج |

### 10.3 الثيمات الجاهزة

يحتوي الملف على قيم معلّقة لـ:

- Ocean Breeze Light.
- Midnight Tech Dark.
- Cool Slate Light.
- Sunset Glow Light.
- Tech Neon Dark.
- Purple Haze Dark.
- Forest Green Dark.
- Amber Sunset Light.
- Rose Quartz Light.
- Cyber Pink Dark.
- Arctic Blue Light.
- Monochrome Dark.
- Lavender Dream Light.

لا يوجد محدد ثيم؛ يتم التفعيل بنقل القيم إلى كتلة `theme` غير المعلّقة.

### 10.4 إضافة شعار

1. ضع الشعار في `static/logos`.
2. أضف مساره تحت `logos`.
3. احفظ `env.yaml`.
4. أعد تحميل الصفحة.

```yaml
logos:
  - static/logos/logo1.png
  - static/logos/ipg1.PNG
```

### 10.5 إعدادات غير موجودة في YAML

- عنوان ربط خادم iPerf3.
- منفذ خادم iPerf3.
- عنوان CSV الخارجي.
- مدة UDP.
- المنفذ الافتراضي للعميل.
- العنوان الافتراضي للهدف.
- نطاق التدفقات.
- المصادقة.
- مهلات الشبكة.

---

## 11. التثبيت والتشغيل

> الخطوات التالية تصف التشغيل المقصود بعد إصلاح مشاكل القسم 3.

### 11.1 المتطلبات

- Python 3.8 أو أحدث.
- Flask وPyYAML وrequests وpsutil.
- iPerf3 متاح.
- على Windows يمكن استخدام `iperf3.exe` مع `cygwin1.dll`.

`requirements.txt` لا يثبّت الإصدارات، لذلك قد تختلف النتائج بين الأجهزة.

### 11.2 Windows

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python run.py
```

أو:

```powershell
.\start_webserver.bat
```

الوصول:

```text
http://localhost:5000
http://<IP-address-of-host>:5000
```

PowerShell لا يبحث عادة في المجلد الحالي عند كتابة `iperf3`، لكن التطبيق يستخدم دالة `iperf_executable()` التي تختار `iperf3.exe` المرفق أولًا، ثم تبحث في PATH. لذلك لا يحتاج المستخدم إلى تعديل PATH لتشغيل النسخة المرفقة.

### 11.3 خادم iPerf3 على Windows

التشغيل على جميع الواجهات:

```powershell
.\start_iperf3_server.bat
```

أو بعنوان ومنفذ محددين:

```powershell
.\start_iperf3_server.bat 192.168.105.203 5201
```

الملف الحالي:

- يستخدم `0.0.0.0:5201` افتراضيًا.
- يقبل عنوان الربط والمنفذ كوسيطين.
- يستخدم `%~dp0iperf3.exe` بدل الاعتماد على PATH.
- يفتح نافذة iPerf3 مستقلة؛ إغلاقها يوقف الخادم.
- لا يستخدم `taskkill` ولا يقتل اختبارات iPerf3 الأخرى.

### 11.4 Linux

```bash
sudo apt update
sudo apt install -y iperf3
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 run.py
```

### 11.5 Docker/Podman

```bash
docker build -f Containerfile -t iperf3-webui:v1.4.0.1
docker run -it -p 5000:5000 -p 5201:5201 -v ./env.yaml:/app/env.yaml iperf3-webui:v1.4.0.1
```

أو:

```bash
docker pull ghcr.io/baalwy/iperf3-webui:v1.4.0.1
```

ملاحظات الصورة:

- `python:3` دون إصدار محدد.
- iPerf3 عبر apt.
- `run.py` كأمر تشغيل افتراضي.
- المنفذان `5000` للويب و`5201` لـ iPerf3.
- المستخدم الجذر افتراضيًا.
- خادم Flask التطويري.
- لا Healthcheck.

### 11.6 التشغيل التلقائي مع Windows

أُضيف ملفان لدعم تشغيل واجهة الويب وخادم iPerf3 تلقائيًا:

- `start_webserver_hidden.vbs`: ينتظر ثلاث ثوانٍ ثم يشغّل `start_webserver.bat` بدون إظهار نافذة.
- `manage_windows_autostart.ps1`: ينشئ أو يحذف اختصار `iPerf3-WebUI.lnk` داخل مجلد Startup الخاص بالمستخدم.

تم إنشاء الاختصار الحالي في:

```text
C:\Users\LattePanda\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\iPerf3-WebUI.lnk
```

لإعادة التفعيل:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\manage_windows_autostart.ps1
```

للتعطيل:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\manage_windows_autostart.ps1 -Disable
```

ملاحظات:

- يبدأ Flask وخادم iPerf3 عند تسجيل الدخول إلى Windows، وليس قبل تسجيل الدخول.
- لا يحتاج الإعداد إلى صلاحيات مسؤول لأنه خاص بالمستخدم الحالي فقط.
- بعد بدء المشروع يمكن التحكم بخادم iPerf3 من المتصفح.
- عند نقل المشروع إلى مجلد آخر، يجب إعادة تشغيل أداة التفعيل لتحديث مسار الاختصار.

### 11.7 OpenWrt وMikroTik: التوجيه بين الرينجات وإصلاح Network unreachable

تثبيت iPerf3 على OpenWrt:

```sh
opkg update
opkg install iperf3
```

#### أ. التصور الموثّق

| الجهاز | العنوان | الدور |
|---|---|---|
| الكمبيوتر | `192.168.10.203/24` | يشغّل واجهة الويب وخادم iPerf3 |
| MikroTik | `192.168.10.1/24` | بوابة شبكة الكمبيوتر |
| MikroTik | `192.168.103.1/24` | بوابة شبكة OpenWrt |
| OpenWrt KT-305H-103 | `192.168.103.223/24` على `br-lan` | عميل iPerf3 |

يجب التحقق من العناوين الفعلية وواجهاتها من MikroTik؛ الجدول السابق يمثل البيئة التي نجح فيها الاختبار.

رسالة `Network unreachable` تعني أن OpenWrt لا يجد مسارًا إلى `192.168.10.203`. لا تعني أن خادم iPerf3 متوقف أو أن المنفذ محجوب؛ عادةً يظهر مهلة أو رفض اتصال في حالات الخادم والجدار الناري.

في التشخيص الموثّق كان MikroTik يستطيع إرسال ping إلى الكمبيوتر وإلى OpenWrt، بينما كان جدول التوجيه في OpenWrt يحتوي على مسار متصل واحد فقط:

```text
192.168.103.0/24 dev br-lan proto kernel scope link src 192.168.103.223
```

ولذلك كانت أوامر ping وiPerf3 من OpenWrt نحو `192.168.10.1` و`192.168.10.203` ترجع `Network unreachable`.

#### ب. Hotspot bypass لا ينشئ توجيهًا

قاعدة MikroTik من النوع `type=bypassed` تتجاوز تسجيل الدخول إلى Hotspot فقط. لا تنشئ مسارًا بين `192.168.103.0/24` و`192.168.10.0/24`، ولا تفتح المنفذ `5201` تلقائيًا.

مثال:

```routeros
/ip hotspot ip-binding
add mac-address="AA:BB:CC:DD:EE:FF" type=bypassed comment="PC"
add mac-address="50:46:AE:8D:49:CD" type=bypassed comment="OpenWrt"
```

استخدم عنوان MAC الذي يراه MikroTik فعلًا. عنوان `br-lan` الموثّق في OpenWrt هو `50:46:AE:8D:49:CD`، لكن العنوان الظاهر قد يختلف إذا كان الاتصال عبر منفذ سلكي أو لاسلكي آخر. تحقق منه من:

```routeros
/ip hotspot hosts print
/ip hotspot ip-binding print
```

#### ج. التحقق من MikroTik

```routeros
/ip address print
/ip route print
```

يجب أن يرى MikroTik مسارين متصلين على الأقل:

```text
DAC 192.168.10.0/24
DAC 192.168.103.0/24
```

اختبر من MikroTik:

```routeros
/ping 192.168.10.203
/ping 192.168.103.223
```

نجاح ping من MikroTik لا يعني أن OpenWrt يعرف طريق العودة؛ يجب اختبار OpenWrt أيضًا.

#### د. المسار المؤقت على OpenWrt

لإضافة مسار إلى شبكة الكمبيوتر فقط:

```sh
ip route add 192.168.10.0/24 via 192.168.103.1 dev br-lan
```

هذا الأمر **مؤقت**؛ يحذفه reboot أو `/etc/init.d/network restart`، ولا يُحفظ في ملف. يجب أن تكون `192.168.103.1` عنوان MikroTik الموجود على نفس شبكة OpenWrt، وليس بوابة الكمبيوتر `192.168.10.1`.

بعد إضافته يجب أن يصبح `ip route` كالتالي:

```text
192.168.10.0/24 via 192.168.103.1 dev br-lan
192.168.103.0/24 dev br-lan proto kernel scope link src 192.168.103.223
```

ثم اختبر بالترتيب:

```sh
ip route
ping -c 3 192.168.103.1
ping -c 3 192.168.10.1
ping -c 3 192.168.10.203
iperf3 -c 192.168.10.203 -p 5201
```

#### هـ. حفظ المسار دائمًا بأوامر UCI

```sh
r=$(uci add network route)
uci set network.$r.interface='lan'
uci set network.$r.target='192.168.10.0'
uci set network.$r.netmask='255.255.255.0'
uci set network.$r.gateway='192.168.103.1'
uci commit network
/etc/init.d/network restart
```

يُحفظ الإعداد في:

```text
/etc/config/network
```

استخدم `lan` لأنها الواجهة المنطقية في UCI، بينما `br-lan` اسم واجهة Kernel. إذا كان اسم قسم الشبكة مختلفًا في جهازك، استخرج الأسماء من:

```sh
uci show network
```

#### و. حفظ المسار دائمًا من LuCI

```text
Network → Routing → Static Routes
```

قد يظهر الاسم في بعض الإصدارات:

```text
Network → Routing → Static IPv4 Routes
```

اضغط Add وأدخل:

| الحقل | القيمة |
|---|---|
| Name | `to_pc_network` |
| Interface | `LAN` |
| Destination / Target | `192.168.10.0` |
| Netmask | `255.255.255.0` |
| Gateway | `192.168.103.1` |
| Metric | `0` |
| Disabled | غير محدد |

إذا قبل حقل Destination صيغة CIDR، استخدم:

```text
192.168.10.0/24
```

ثم اضغط `Save & Apply`.

#### ز. الفرق بين المسار الثابت والبوابة الافتراضية

المسار الثابت السابق يخص `192.168.10.0/24` فقط. إذا أردت وصول OpenWrt إلى الإنترنت وبقية الشبكات أيضًا، اضبط البوابة الافتراضية في:

```text
Network → Interfaces → LAN → Edit → Advanced Settings
```

الGateway وDNS:

```text
192.168.103.1
```

أو بأوامر UCI، بافتراض أن قسم الواجهة اسمه `lan`:

```sh
uci set network.lan.gateway='192.168.103.1'
uci set network.lan.dns='192.168.103.1'
uci commit network
/etc/init.d/network restart
```

لا تجعل بوابة OpenWrt هي `192.168.10.1` ما دام عنوانه `192.168.103.223/24`؛ البوابة يجب أن تكون على شبكته المباشرة.

#### ح. قواعد جدار الحماية على MikroTik

بعد نجاح ping، إذا فشل iPerf3 تحقق من قواعد `forward`. ضع قواعد القبول قبل أي قاعدة `drop` أو `reject` في نفس السلسلة.

TCP:

```routeros
/ip firewall filter
add chain=forward action=accept comment="OpenWrt to PC iPerf3 TCP" src-address=192.168.103.223 dst-address=192.168.10.203 protocol=tcp dst-port=5201 connection-state=new,established,related
add chain=forward action=accept comment="PC replies to OpenWrt TCP" src-address=192.168.10.203 dst-address=192.168.103.223 protocol=tcp src-port=5201 connection-state=established,related
```

UDP:

```routeros
/ip firewall filter
add chain=forward action=accept comment="OpenWrt to PC iPerf3 UDP" src-address=192.168.103.223 dst-address=192.168.10.203 protocol=udp dst-port=5201
add chain=forward action=accept comment="PC replies to OpenWrt UDP" src-address=192.168.10.203 dst-address=192.168.103.223 protocol=udp src-port=5201
```

إذا ظلت القواعد لا تعمل، تحقق من ترتيبها ومن وجود FastTrack أو قواعد Hotspot أخرى تمنع المرور.

#### ط. التحقق بعد إعادة التشغيل

بعد حفظ المسار الثابت، أعد تشغيل OpenWrt ثم نفّذ:

```sh
ip route
ping -c 3 192.168.10.203
iperf3 -c 192.168.10.203 -p 5201
```

تفسير سريع للنتائج:

| النتيجة | المعنى |
|---|---|
| `Network unreachable` | لا يزال المسار أو البوابة غير صحيحين |
| ping succeeds but iPerf3 times out | مسار موجود؛ افحص جدار الحماية والمنفذ |
| `Connection refused` | لا توجد خدمة iPerf3 تستمع على المنفذ المحدد |
| iPerf3 completes | التوجيه والمنفذ يعملان |

في البيئة الموثقة نجح الاختبار بعد إضافة المسار، وكانت النتيجة النهائية نحو `18.6 Mbits/sec` للـsender و`18.0 Mbits/sec` للـreceiver. هذا يؤكد أن المشكلة كانت في التوجيه على OpenWrt، وليست في خادم iPerf3.

---

## 12. مرجع HTTP وSSE

### 12.1 بدء اختبار

```http
POST /run_iperf
Content-Type: application/json
```

```json
{
  "protocol": "tcp",
  "mode": "download",
  "streams": 4,
  "target": "192.168.1.10",
  "bandwidth": "0",
  "port": 5201,
  "units": "Mbps"
}
```

الاستجابة المتوقعة:

```json
{"status": "iperf3 started"}
```

أخطاء محتملة:

```text
Invalid input: No JSON provided.
Target is required.
Invalid protocol. Must be "tcp" or "udp".
Streams must be between 1 and 128.
An iPerf3 test is already running.
```

### 12.2 البث

```http
GET /stream_iperf
Accept: text/event-stream
```

```text
event: line
data: [ ID] Interval           Transfer     Bitrate

event: line
data: [  5]   0.00-1.00   sec  1.00 MBytes  8.38 Mbits/sec

data: 8.38

event: line
data: [SUM]   0.00-1.00   sec  8.50 MBytes  71.2 Mbits/sec

data: 71.2

event: line
data: iperf Done.

data: -1
```

في المتصفح:

```javascript
const eventSource = new EventSource('/stream_iperf');

eventSource.addEventListener('line', (event) => {
    console.log(event.data);
});

eventSource.onmessage = (event) => {
    if (event.data === '-1') eventSource.close();
};
```

### 12.3 بث خادم iPerf3 المحلي

```http
GET /stream_iperf_server?reset=1&units=Mbps
Accept: text/event-stream
```

يستخدم هذا المسار نفس نوع أحداث `line` و`data`، لكنه يبث مخرجات خادم iPerf3 بدل اختبار العميل. كل اتصال يبدأ من موضعه الخاص في السجل، ولا يستهلك أسطر المشاهدين الآخرين.

### 12.4 حالة الخادم

```http
GET /iperf_server_status
```

```json
{"running": true, "bind_address": "0.0.0.0", "port": 5201}
```

### 12.5 واجهات الشبكة

```http
GET /network_interfaces
```

يعيد اسم الواجهة وعناوين IPv4 وأقنعة الشبكة و`isup`. تم إصلاح تكرار تعريف المسار.

### 12.6 الإصدار

```http
GET /iperf_version
```

الشكل:

```json
{"version": "iperf 3.x client running on: <hostname>"}
```

تمت معالجة Windows دون `head`.

### 12.6 بدء وإيقاف خادم iPerf3

```http
POST /start_iperf_server
Content-Type: application/json
```

```json
{"bind_address": "0.0.0.0", "port": 5201}
```

```http
POST /stop_iperf_server
```

الإيقاف يعيد دائمًا JSON، وحالته `200` سواء كان الخادم يعمل أو متوقفًا. إعادة التشغيل تتم من الواجهة بإرسال Stop ثم Start.

---

## 13. سيناريوهات الاستخدام

- **خادم عام:** افتح المنتقي، ابحث، اختر صفًا، ثم Run.
- **خادم يدوي:** أدخل Target وPort وProtocol وMode وUnits وStreams ثم Run؛ جميع الحقول مربوطة الآن.
- **TCP:** بلا Bandwidth، مع `-P` للتدفقات و`-R` للتنزيل.
- **UDP:** مع `-u -b` ومدة 10 ثوانٍ؛ قيمة `0` تعني الحد الأقصى بحسب سلوك iPerf3.
- **خادم محلي:** اختر Listen Address أو `0.0.0.0`، اضغط Start، ثم استخدم IP القابل للوصول من الجهاز العميل.
- **اختبار عكسي:** شغّل `iperf3 -c <IP-الكمبيوتر> -p 5201` من الجهاز الخارجي؛ تظهر مخرجات السيرفر في صفحة الكمبيوتر تلقائيًا مع العدّاد وAverage وMaximum.
- **شبكة أخرى:** إذا كان العميل في `192.168.105.0/24`، استخدم عنوان الكمبيوتر الموجود في تلك الشبكة أو مرّر عبر راوتر، وافتح المنفذ في جدار الحماية.

---

## 14. الأمان والخصوصية

التطبيق يستمع على `0.0.0.0` ولا يوفر:

- مصادقة.
- صلاحيات.
- CSRF protection.
- Rate limiting.
- عزل بين المستخدمين.
- TLS داخليًا.

لا يُنصح بنشره مباشرة على الإنترنت. الأنسب شبكة محلية موثوقة أو Reverse Proxy مع HTTPS ومصادقة.

| الخطر | السبب |
|---|---|
| حركة شبكة غير مصرّح بها | المستخدم يحدد Target وPort |
| أهداف داخلية | الخادم ينفّذ الاتصال نيابة عن المستخدم |
| استهلاك الموارد | لا حدود صارمة للاختبارات |
| روابط خارجية | FlagCDN وGoogle Fonts وقائمة الخوادم | يُنصح بسياسة CSP وشبكة موثوقة |
| تسريب النتائج | حالة عامة على مستوى التطبيق |
| تعطيل الخادم | أي مستخدم يستطيع Stop |
| كشف معلومات الشبكة | مسار الواجهات بلا مصادقة |

نقاط إيجابية: `/run_iperf` يستخدم قائمة وسائط بدل `shell=True`، ولا توجد أسرار في الكود، والتحقق من المدخلات موجود، وبطاقة CSV تستخدم DOM آمنًا، وتوجد أقفال تمنع الاختبارات والخوادم المتزامنة.

التوصيات:

- شبكة موثوقة وجدار حماية.
- مصادقة وHTTPS عبر Reverse Proxy.
- خادم WSGI إنتاجي.
- عدم تفعيل Debug على شبكة مفتوحة.
- سياسة CSP للموارد الخارجية.

---

## 15. الأداء والموثوقية

- `test_lock` يمنع بدء اختبارين متزامنين، و`iperf_server_lock` يمنع بدء خادمين.
- مخرجات خادم iPerf3 تُقرأ عبر `PIPE` وتُحفظ في سجل مرقّم محدود الحجم بدل توجيهها إلى `DEVNULL`.
- `test_done` يضمن إنهاء SSE بعد انتهاء العملية أو فشلها.
- `output_lines` الخاص باختبار العميل ما زال مشتركًا ومصممًا لمستهلك واحد، أما سجل خادم iPerf3 فيدعم عدة مشاهدين بمؤشر مستقل لكل اتصال.
- لا توجد Cancel أو مهلة عامة لاختبار العميل.
- EventSource بلا معرفات اختبار؛ إعادة الاتصال قد لا تستعيد النتائج بشكل صحيح.
- السجل في المتصفح قد ينمو دون حد واضح.

المشروع مناسب لأداة داخلية صغيرة على شبكة موثوقة، لكنه يحتاج جلسات وطوابير مستقلة قبل البيئات متعددة المستخدمين.

---

## 16. خطة الاختبار

تم تنفيذ الفحوص التالية:

- [x] استيراد `app.py` وفحص الصياغة.
- [x] اختبار `/` و`/test` و`/network_interfaces` و`/iperf_server_status` و`/iperf_version` عبر Flask test client.
- [x] اختبار Start على `0.0.0.0:5201` ثم Stop والتحقق من JSON.
- [x] اختبار رفض عنوان ربط غير محلي.
- [x] فحص صياغة ملفات JavaScript المعدّلة.
- [x] مراجعة ربط الحقول والأزرار وإظهار Bandwidth لـ UDP.

اختبارات متبقية:

- [x] اختبار TCP Upload بتدفق واحد وDownload بتدفقين عبر SSE.
- [x] اختبار UDP بـ `10M` عبر SSE.
- [x] اختبار الواجهة في المتصفح: Start وStop وRun وComplete دون خطأ JSON.
- [ ] فحص بصري إضافي على الجوال.
- [ ] اختبار العميل من شبكة فرعية أخرى عبر راوتر.
- [ ] اختبار Docker ومستخدمين متزامنين وقطع SSE.
- [ ] إضافة حزمة اختبارات آلية دائمة.

أمر تشخيصي:

```powershell
python -c "import app; print(app.app.url_map)"
```

---

## 17. أولويات الصيانة

| الأولوية | الإجراءات |
|---|---|
| P0 مكتمل | ربط الحقول والأزرار، وإصلاح Stop، وتمرير `default_port`، ومعالجة `/test`، وإصلاح الإصدار على Windows، وإزالة العنوان الثابت |
| P1 | Cancel، وجلسات وطوابير مستقلة لكل اختبار، ومعرفات SSE، وحدود الموارد، وسجل نتائج |
| P2 | pytest، وخادم WSGI، وتثبيت التبعيات، ومستخدم Docker غير root وHealthcheck، ومصادقة وCSP |

تنظيفات مستقبلية:

- حسم استخدام `speedometer.js`.
- توحيد رسائل الخطأ في الواجهة.
- إضافة حد لطول سجل المتصفح.

---

## 18. مسرد المصطلحات

| المصطلح | المعنى |
|---|---|
| iPerf3 | أداة قياس Throughput |
| TCP / UDP | بروتوكولان للنقل؛ TCP موثوق وUDP لا يضمن التسليم |
| Stream | تدفق بيانات مستقل |
| Upload / Download | إرسال إلى الخادم / استقبال منه |
| Flask / Jinja2 | إطار Python خفيف / محرك قوالبه |
| SSE / EventSource | بث أحادي الاتجاه / واجهة المتصفح لقراءته |
| CSV | صيغة نصية منفصلة بفواصل |
| CSRF / XSS | طلب مزيف / حقن محتوى في الصفحة |
| WSGI | واجهة تشغيل تطبيقات Python مع خوادم الويب |
| Reverse Proxy | خادم وسيط للتشفير والمصادقة والتوجيه |

---

## 19. الخلاصة

المشروع يقدّم فكرة بسيطة ومفيدة: واجهة ويب خفيفة حول iPerf3 مع بث مباشر وثيمات قابلة للتخصيص ومنتقي خوادم عام.

تم إصلاح تكرار مسارات Flask، واستجابة Stop، وربط حقول الواجهة، والتحقق من المدخلات، وإنهاء SSE، وقراءة الإصدار على Windows، وإضافة اختيار عنوان الاستماع ومنفذ الخادم. كما صار ملف تشغيل Windows يدعم جميع الواجهات افتراضيًا ولا يقتل عمليات iPerf3 الأخرى.

النسخة مناسبة للاستخدام الداخلي على شبكة موثوقة. تبقى التحسينات الأمنية والإنتاجية، خاصة المصادقة وخادم WSGI، وفصل الجلسات والطوابير، وإضافة اختبارات آلية دائمة.
