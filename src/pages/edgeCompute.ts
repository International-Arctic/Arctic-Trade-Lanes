/**
 * /edge and /{lc}/edge (2026-12-12) -- the local-first intelligence surface.
 *
 * One page, three honest layers:
 *   1. a capability probe of the visitor's device (client-side, nothing uploaded)
 *   2. offline hybrid retrieval (BM25 + int8 vectors, RRF + MMR) over an embedded corpus, persisted in IndexedDB
 *   3. an OpenAI-compatible chat box that only talks to an engine the visitor
 *      runs themselves (QVAC, WebLLM, llama.cpp, Ollama, a household peer)
 *
 * The heavy lifting lives in /edge/edge-core.mjs (shared with other $ATL/$UM
 * properties and unit-tested in src/edge/), so this module is markup + copy.
 * No model weights are bundled: the ladder names what fits, the manifest says
 * where weights come from, and nothing is downloaded without an explicit click.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";
import { PAY_WALLET } from "../api/x402Routes";
import { poolSnapshot } from "../edge/poolCore";
import { HOME_LOCALES, LOCALE_NAMES as LOCALE_NAMES_ALL } from "../home/homeExtras";
// @ts-ignore -- plain shared ESM, also loaded by the browser
import { EDGE_TIERS, edgeTier } from "../../public/edge/edge-core.mjs";

const SITE = "https://arctictradelanes.com";
/** Content hashes so a changed edge module is never served from a browser cache. */
const EDGE_ASSET_V = (() => {
  const h = (rel: string) => createHash("sha256").update(readFileSync(new URL(rel, import.meta.url))).digest("hex").slice(0, 10);
  try {
    return { client: h("../../public/edge/edge-client.js"), core: h("../../public/edge/edge-core.mjs"), contrib: h("../../public/edge/edge-contrib.js"), queue: h("../../public/edge/edge-contrib-queue.mjs") };
  } catch {
    return { client: "1", core: "1", contrib: "1", queue: "1" };
  }
})();
// ARCTIC-LANGS-20261218: the served locale set is HOME_LOCALES, never a second copy of it.
const LOCALES = HOME_LOCALES;
type Lc = (typeof LOCALES)[number];

const LOCALE_NAMES: Record<string, string> = LOCALE_NAMES_ALL;

type Copy = {
  title: string; lede: string; caps_h: string; devices_h: string; devices_lede: string; search_h: string; search_ph: string;
  model_h: string; chat_h: string; engine_l: string; connect: string; chat_ph: string;
  send: string; privacy_h: string; privacy_note: string; langs_h: string; pay_h: string; back: string;
};

const EN: Copy = {
  title: "Edge compute — ATL intelligence on your own device",
  lede: "Local-first layer: search this site offline, run a small model on your hardware, and opt in to sharing spare compute.",
  caps_h: "What this device can do",
  devices_h: "Where the edge layer fits",
  devices_lede: "Every modern device class runs some of its intelligence locally. This page probes what yours can actually do, and says where ATL runs on each class instead of assuming everything happens in the cloud.",
  search_h: "Offline search",
  search_ph: "Search ATL pages stored on this device",
  model_h: "Local model",
  chat_h: "Local chat (OpenAI-compatible)",
  engine_l: "Engine URL",
  connect: "Connect",
  chat_ph: "Ask about Arctic routes, ports, capital…",
  send: "Send",
  privacy_h: "Privacy",
  privacy_note: "Local paths never send your text off the device. Nothing here runs without your action.",
  langs_h: "Languages and local translation",
  pay_h: "Machine-payable access",
  back: "Back to the atlas",
  pair_copied: "Handoff link copied.",
};

const L10N: Record<string, Partial<Copy>> = {
  nn: {
    title: "Kantkomputering - ATL-intelligens på eininga di",
    lede: "Eit lokalt-fyrst lag: søkjer i nettstaden utan net, køyrer ein liten modell på maskinvara di og deler ledig datakraft frivillig.",
  },
  se: {
    title: "Ravddaortnet - ATL-čeahppivuohta du láhtis",
    lede: "Lokála vuosttaš geardi: ohca neahttasajis fierpmádaga haga ja bálkká bihtálaš mudeli du láhtis.",
  },
  kl: {
    title: "ATL nammineq qarasaasiani",
  },
  iu: {
    title: "ATL ᖃᕆᑕᐅᔭᒃᑯᑦ",
  },
  fo: {
    title: "Edge-kunning - ATL-grein á tínum tóli",
    lede: "Eitt lokalt-fyrst lag: leitar á netsíðuni uttan net, koyr ein lítlan modell á tínum hardware og deilir tøka mátt.",
  },
  ru: { title: "Вычисления на периферии — интеллект ATL на вашем устройстве", lede: "Локальный слой: поиск по сайту офлайн, небольшая модель на вашем железе и добровольное участие в общих вычислениях.", caps_h: "Что умеет это устройство", search_h: "Офлайн-поиск", search_ph: "Поиск по страницам ATL, сохранённым на устройстве", model_h: "Локальная модель", chat_h: "Локальный чат (совместим с OpenAI)", engine_l: "Адрес движка", connect: "Подключить", chat_ph: "Спросите о маршрутах, портах, капитале Арктики…", send: "Отправить", privacy_h: "Приватность", privacy_note: "Локальные сценарии не отправляют ваш текст с устройства. Здесь ничего не запускается без вашего действия.", pay_h: "Машинная оплата доступа", back: "Назад к атласу", devices_h: "Где работает периферийный слой", devices_lede: "Каждый современный класс устройств выполняет часть интеллекта локально. Эта страница проверяет, что реально умеет ваше устройство, и объясняет, что ATL делает на каждом классе, вместо допущения, что всё происходит в облаке." },
  zh: { title: "边缘计算 — 在您自己的设备上运行 ATL 智能", lede: "本地优先层：离线搜索本站、在您的硬件上加载小型模型，并可选择共享闲置算力。", caps_h: "此设备支持的能力", search_h: "离线搜索", search_ph: "搜索已缓存到此设备的 ATL 页面", model_h: "本地模型", chat_h: "本地对话（兼容 OpenAI）", engine_l: "引擎地址", connect: "连接", chat_ph: "询问北极航线、港口、资本…", send: "发送", privacy_h: "隐私", privacy_note: "本地路径不会把您的文本发送到设备之外。没有您的操作，这里不会运行任何东西。", pay_h: "机器可支付访问", back: "返回地图集", devices_h: "边缘层适用之处", devices_lede: "每一类现代设备都会在本地运行一部分智能。本页检测您的设备实际能做什么，并说明 ATL 在各类设备上的运行方式，而不是假设一切都在云端完成。" },
  ja: { title: "エッジコンピューティング — ATL のインテリジェンスを自分の端末で", lede: "ローカルファーストの層です。オフラインでサイト内を検索し、手持ちのハードウェアで小型モデルを動かし、余剰計算資源の共有は任意で参加できます。", caps_h: "この端末でできること", search_h: "オフライン検索", search_ph: "この端末に保存された ATL のページを検索", model_h: "ローカルモデル", chat_h: "ローカルチャット（OpenAI 互換）", engine_l: "エンジン URL", connect: "接続", chat_ph: "北極海航路・港湾・資本について質問…", send: "送信", privacy_h: "プライバシー", privacy_note: "ローカルの経路では入力が端末の外に出ません。ここではあなたの操作なしに何も実行されません。", pay_h: "機械決済アクセス", back: "アトラスに戻る", devices_h: "エッジ層が動く場所", devices_lede: "現代のあらゆるデバイスは、ある程度の知能をローカルで動かします。このページは、お使いの端末が実際に何をできるかを調べ、すべてがクラウドで起きると仮定せず、各クラスで ATL がどこで動くかを示します。" },
  ko: { title: "엣지 컴퓨팅 — 내 기기에서 ATL 인텔리전스 실행", lede: "로컬 우선 계층: 사이트를 오프라인으로 검색하고, 내 하드웨어에 소형 모델을 올리고, 여유 컴퓨팅을 선택적으로 공유합니다.", caps_h: "이 기기에서 할 수 있는 것", search_h: "오프라인 검색", search_ph: "이 기기에 캐시된 ATL 페이지 검색", model_h: "로컬 모델", chat_h: "로컬 채팅(OpenAI 호환)", engine_l: "엔진 URL", connect: "연결", chat_ph: "북극 항로·항구·자본에 대해 질문…", send: "보내기", privacy_h: "개인정보", privacy_note: "로컬 경로는 텍스트를 기기 밖으로 보내지 않습니다. 여기서는 사용자의 조작 없이 아무것도 실행되지 않습니다.", pay_h: "기계 결제 접근", back: "지도로 돌아가기", devices_h: "엣지 레이어가 작동하는 곳", devices_lede: "모든 현대 기기는 일부 지능을 로컬에서 실행합니다. 이 페이지는 사용자의 기기가 실제로 무엇을 할 수 있는지 확인하고, 모든 것이 클라우드에서 일어난다고 가정하지 않고 각 기기 등급에서 ATL이 어디서 실행되는지 설명합니다." },
  el: { title: "Υπολογισμός άκρης — νοημοσύνη ATL στη συσκευή σου", lede: "Ένα επίπεδο τοπικής προτεραιότητας: αναζήτηση στον ιστότοπο εκτός σύνδεσης, μικρό μοντέλο στο υλικό σου και προαιρετική κοινή χρήση υπολογιστικής ισχύος.", caps_h: "Τι μπορεί να κάνει αυτή η συσκευή", search_h: "Αναζήτηση εκτός σύνδεσης", search_ph: "Αναζήτηση σε σελίδες ATL αποθηκευμένες σε αυτή τη συσκευή", model_h: "Τοπικό μοντέλο", chat_h: "Τοπική συνομιλία (συμβατή με OpenAI)", engine_l: "URL μηχανής", connect: "Σύνδεση", chat_ph: "Ρώτησε για αρκτικές διαδρομές, λιμάνια, κεφάλαια…", send: "Αποστολή", privacy_h: "Απόρρητο", privacy_note: "Οι τοπικές διαδρομές δεν στέλνουν ποτέ το κείμενό σου εκτός συσκευής. Τίποτα εδώ δεν εκτελείται χωρίς ενέργειά σου.", pay_h: "Πρόσβαση με μηχανική πληρωμή", back: "Επιστροφή στον άτλαντα", devices_h: "Πού ταιριάζει το επίπεδο άκρης", devices_lede: "Κάθε σύγχρονη κατηγορία συσκευής εκτελεί μέρος της νοημοσύνης τοπικά. Αυτή η σελίδα ελέγχει τι μπορεί πραγματικά η δική σου και λέει πού τρέχει το ATL σε κάθε κατηγορία, αντί να υποθέτει ότι όλα γίνονται στο cloud." },
  de: { title: "Edge-Compute — ATL-Intelligenz auf deinem Gerät", lede: "Eine Local-First-Schicht: die Seite offline durchsuchen, ein kleines Modell auf deiner Hardware laden und freie Rechenleistung freiwillig teilen.", caps_h: "Was dieses Gerät kann", search_h: "Offline-Suche", search_ph: "Auf diesem Gerät gespeicherte ATL-Seiten durchsuchen", model_h: "Lokales Modell", chat_h: "Lokaler Chat (OpenAI-kompatibel)", engine_l: "Engine-URL", connect: "Verbinden", chat_ph: "Frag zu arktischen Routen, Häfen, Kapital…", send: "Senden", privacy_h: "Datenschutz", privacy_note: "Lokale Wege senden deinen Text nie vom Gerät. Hier läuft nichts ohne deine Aktion.", pay_h: "Maschinell bezahlbarer Zugang", back: "Zurück zum Atlas", devices_h: "Wo die Edge-Schicht passt", devices_lede: "Jede moderne Geräteklasse führt einen Teil der Intelligenz lokal aus. Diese Seite prüft, was dein Gerät tatsächlich kann, und sagt, wo ATL auf jeder Klasse läuft – statt anzunehmen, dass alles in der Cloud passiert." },
  nl: { title: "Edge-computing — ATL-intelligentie op je eigen apparaat", lede: "Een local-first laag: zoek de site offline, laad een klein model op je hardware en deel vrije rekenkracht als je wilt.", caps_h: "Wat dit apparaat kan", search_h: "Offline zoeken", search_ph: "Zoek in ATL-pagina's die op dit apparaat zijn opgeslagen", model_h: "Lokaal model", chat_h: "Lokale chat (OpenAI-compatibel)", engine_l: "Engine-URL", connect: "Verbinden", chat_ph: "Vraag naar Arctische routes, havens, kapitaal…", send: "Versturen", privacy_h: "Privacy", privacy_note: "Lokale paden sturen je tekst nooit van het apparaat. Niets hier draait zonder jouw actie.", pay_h: "Machinaal betaalbare toegang", back: "Terug naar de atlas", devices_h: "Waar de edge-laag past", devices_lede: "Elke moderne apparaatklasse voert een deel van de intelligentie lokaal uit. Deze pagina controleert wat het jouwe echt kan en zegt waar ATL op elke klasse draait, in plaats van aan te nemen dat alles in de cloud gebeurt." },
  fr: { title: "Calcul en périphérie — l'intelligence ATL sur votre appareil", lede: "Une couche locale d'abord : recherchez le site hors ligne, chargez un petit modèle sur votre matériel et partagez vos ressources inutilisées si vous le souhaitez.", caps_h: "Ce que cet appareil sait faire", search_h: "Recherche hors ligne", search_ph: "Rechercher dans les pages ATL enregistrées sur cet appareil", model_h: "Modèle local", chat_h: "Chat local (compatible OpenAI)", engine_l: "URL du moteur", connect: "Connecter", chat_ph: "Posez une question sur les routes, ports et capitaux arctiques…", send: "Envoyer", privacy_h: "Confidentialité", privacy_note: "Les chemins locaux n'envoient jamais votre texte hors de l'appareil. Rien ne s'exécute ici sans votre action.", pay_h: "Accès payable par machine", back: "Retour à l'atlas", devices_h: "Où se place la couche périphérique", devices_lede: "Chaque classe d'appareil moderne exécute une partie de l'intelligence en local. Cette page vérifie ce que le vôtre sait réellement faire et indique où ATL s'exécute sur chaque classe, sans supposer que tout se passe dans le cloud." },
  es: { title: "Cómputo en el borde: inteligencia de ATL en tu dispositivo", lede: "Una capa local primero: busca en el sitio sin conexión, carga un modelo pequeño en tu hardware y comparte capacidad libre si quieres.", caps_h: "Lo que puede hacer este dispositivo", search_h: "Búsqueda sin conexión", search_ph: "Buscar en las páginas de ATL guardadas en este dispositivo", model_h: "Modelo local", chat_h: "Chat local (compatible con OpenAI)", engine_l: "URL del motor", connect: "Conectar", chat_ph: "Pregunta por rutas, puertos y capital del Ártico…", send: "Enviar", privacy_h: "Privacidad", privacy_note: "Las rutas locales nunca envían tu texto fuera del dispositivo. Aquí nada se ejecuta sin tu acción.", pay_h: "Acceso pagable por máquina", back: "Volver al atlas", devices_h: "Dónde encaja la capa de borde", devices_lede: "Cada clase de dispositivo moderna ejecuta parte de la inteligencia en local. Esta página comprueba lo que el tuyo puede hacer de verdad y dice dónde se ejecuta ATL en cada clase, sin suponer que todo ocurre en la nube." },
  it: { title: "Edge computing — l'intelligenza di ATL sul tuo dispositivo", lede: "Uno strato local-first: cerca nel sito offline, carica un piccolo modello sul tuo hardware e condividi potenza inutilizzata se vuoi.", caps_h: "Cosa può fare questo dispositivo", search_h: "Ricerca offline", search_ph: "Cerca nelle pagine ATL salvate su questo dispositivo", model_h: "Modello locale", chat_h: "Chat locale (compatibile OpenAI)", engine_l: "URL del motore", connect: "Connetti", chat_ph: "Chiedi di rotte, porti e capitali artici…", send: "Invia", privacy_h: "Privacy", privacy_note: "I percorsi locali non inviano mai il testo fuori dal dispositivo. Qui nulla viene eseguito senza la tua azione.", pay_h: "Accesso pagabile da macchina", back: "Torna all'atlante", devices_h: "Dove si colloca lo strato edge", devices_lede: "Ogni classe di dispositivo moderna esegue parte dell'intelligenza in locale. Questa pagina verifica cosa sa fare davvero il tuo e dice dove ATL gira su ogni classe, senza dare per scontato che tutto avvenga nel cloud." },
  pt: { title: "Computação na borda — inteligência ATL no seu dispositivo", lede: "Uma camada local primeiro: pesquise o site offline, carregue um modelo pequeno no seu hardware e compartilhe capacidade livre se quiser.", caps_h: "O que este dispositivo faz", search_h: "Pesquisa offline", search_ph: "Pesquisar páginas ATL guardadas neste dispositivo", model_h: "Modelo local", chat_h: "Chat local (compatível com OpenAI)", engine_l: "URL do motor", connect: "Conectar", chat_ph: "Pergunte sobre rotas, portos e capital do Ártico…", send: "Enviar", privacy_h: "Privacidade", privacy_note: "Os caminhos locais nunca enviam o seu texto para fora do dispositivo. Nada aqui é executado sem a sua ação.", pay_h: "Acesso pagável por máquina", back: "Voltar ao atlas", devices_h: "Onde a camada de borda se encaixa", devices_lede: "Toda classe de dispositivo moderna executa parte da inteligência localmente. Esta página verifica o que o seu realmente consegue fazer e diz onde o ATL corre em cada classe, em vez de assumir que tudo acontece na nuvem." },
  tr: { title: "Uç bilişim — ATL zekâsı kendi cihazınızda", lede: "Yerel öncelikli bir katman: siteyi çevrimdışı arayın, donanımınızda küçük bir model çalıştırın ve boş hesaplama gücünü isterseniz paylaşın.", caps_h: "Bu cihaz neler yapabilir", search_h: "Çevrimdışı arama", search_ph: "Bu cihazda kayıtlı ATL sayfalarında ara", model_h: "Yerel model", chat_h: "Yerel sohbet (OpenAI uyumlu)", engine_l: "Motor URL'si", connect: "Bağlan", chat_ph: "Arktik rotalar, limanlar, sermaye hakkında sorun…", send: "Gönder", privacy_h: "Gizlilik", privacy_note: "Yerel yollar metninizi cihazdan dışarı göndermez. Burada sizin işleminiz olmadan hiçbir şey çalışmaz.", pay_h: "Makineyle ödenebilir erişim", back: "Atlasa dön", devices_h: "Uç katmanı nereye oturuyor", devices_lede: "Her modern cihaz sınıfı zekânın bir kısmını yerelde çalıştırır. Bu sayfa sizin cihazınızın gerçekten ne yapabildiğini ölçer ve her şeyin bulutta olduğunu varsaymak yerine ATL'in her sınıfta nerede çalıştığını söyler." },
  ar: { title: "الحوسبة الطرفية — ذكاء ATL على جهازك", lede: "طبقة محلية أولًا: ابحث في الموقع دون اتصال، وحمّل نموذجًا صغيرًا على عتادك، وشارك قدرة الحوسبة الفائضة إن أردت.", caps_h: "ما يستطيع هذا الجهاز فعله", search_h: "بحث دون اتصال", search_ph: "ابحث في صفحات ATL المحفوظة على هذا الجهاز", model_h: "نموذج محلي", chat_h: "محادثة محلية (متوافقة مع OpenAI)", engine_l: "عنوان المحرك", connect: "اتصال", chat_ph: "اسأل عن مسارات القطب الشمالي والموانئ والرأسمال…", send: "إرسال", privacy_h: "الخصوصية", privacy_note: "لا ترسل المسارات المحلية نصك خارج الجهاز. لا شيء هنا يعمل دون إجراء منك.", pay_h: "وصول قابل للدفع الآلي", back: "العودة إلى الأطلس", devices_h: "أين تناسب طبقة الطرف", devices_lede: "كل فئة أجهزة حديثة تشغّل جزءًا من الذكاء محليًا. تفحص هذه الصفحة ما يستطيعه جهازك فعلًا، وتوضح أين يعمل ATL على كل فئة بدل افتراض أن كل شيء يحدث في السحابة." },
  hi: { title: "एज कंप्यूट — अपने ही डिवाइस पर ATL इंटेलिजेंस", lede: "लोकल-फर्स्ट परत: साइट को ऑफ़लाइन खोजें, अपने हार्डवेयर पर छोटा मॉडल चलाएँ, और खाली कंप्यूट साझा करना चाहें तो करें।", caps_h: "यह डिवाइस क्या कर सकता है", search_h: "ऑफ़लाइन खोज", search_ph: "इस डिवाइस पर सहेजे गए ATL पेज खोजें", model_h: "लोकल मॉडल", chat_h: "लोकल चैट (OpenAI-संगत)", engine_l: "इंजन URL", connect: "कनेक्ट करें", chat_ph: "आर्कटिक मार्गों, बंदरगाहों, पूँजी के बारे में पूछें…", send: "भेजें", privacy_h: "निजता", privacy_note: "लोकल रास्ते आपका टेक्स्ट डिवाइस से बाहर नहीं भेजते। यहाँ आपकी कार्रवाई के बिना कुछ नहीं चलता।", pay_h: "मशीन से भुगतान योग्य पहुँच", back: "एटलस पर वापस", devices_h: "एज परत कहाँ फिट होती है", devices_lede: "हर आधुनिक डिवाइस श्रेणी कुछ बुद्धि स्थानीय रूप से चलाती है। यह पृष्ठ जाँचता है कि आपका डिवाइस वास्तव में क्या कर सकता है, और यह मानने के बजाय कि सब कुछ क्लाउड में होता है, बताता है कि ATL हर श्रेणी पर कहाँ चलता है।" },
  vi: { title: "Điện toán biên — trí tuệ ATL trên thiết bị của bạn", lede: "Lớp ưu tiên cục bộ: tìm kiếm trang web khi ngoại tuyến, chạy mô hình nhỏ trên phần cứng của bạn và chia sẻ công suất nhàn rỗi nếu muốn.", caps_h: "Thiết bị này làm được gì", search_h: "Tìm kiếm ngoại tuyến", search_ph: "Tìm trong các trang ATL đã lưu trên thiết bị này", model_h: "Mô hình cục bộ", chat_h: "Trò chuyện cục bộ (tương thích OpenAI)", engine_l: "URL công cụ", connect: "Kết nối", chat_ph: "Hỏi về tuyến Bắc Cực, cảng, vốn…", send: "Gửi", privacy_h: "Quyền riêng tư", privacy_note: "Các đường cục bộ không bao giờ gửi văn bản khỏi thiết bị. Không có gì ở đây chạy mà không do bạn thao tác.", pay_h: "Truy cập trả tiền bằng máy", back: "Quay lại bản đồ", devices_h: "Lớp biên phù hợp ở đâu", devices_lede: "Mỗi lớp thiết bị hiện đại đều chạy một phần trí tuệ tại chỗ. Trang này kiểm tra thiết bị của bạn thực sự làm được gì và nói rõ ATL chạy ở đâu trên từng lớp, thay vì giả định mọi thứ diễn ra trên đám mây." },
  id: { title: "Komputasi tepi — kecerdasan ATL di perangkat Anda", lede: "Lapisan lokal pertama: cari situs secara offline, jalankan model kecil di perangkat Anda, dan bagikan daya komputasi menganggur bila mau.", caps_h: "Yang bisa dilakukan perangkat ini", search_h: "Pencarian offline", search_ph: "Cari halaman ATL yang tersimpan di perangkat ini", model_h: "Model lokal", chat_h: "Obrolan lokal (kompatibel OpenAI)", engine_l: "URL mesin", connect: "Hubungkan", chat_ph: "Tanya soal rute Arktik, pelabuhan, modal…", send: "Kirim", privacy_h: "Privasi", privacy_note: "Jalur lokal tidak pernah mengirim teks Anda keluar perangkat. Tidak ada yang berjalan di sini tanpa tindakan Anda.", pay_h: "Akses yang bisa dibayar mesin", back: "Kembali ke atlas", devices_h: "Di mana lapisan tepi cocok", devices_lede: "Setiap kelas perangkat modern menjalankan sebagian kecerdasan secara lokal. Halaman ini memeriksa apa yang benar-benar bisa dilakukan perangkat Anda dan menjelaskan di mana ATL berjalan pada tiap kelas, alih-alih menganggap semuanya terjadi di cloud." },
  da: { title: "Edge-computing — ATL-intelligens på din egen enhed", lede: "Et local-first-lag: søg på siden offline, indlæs en lille model på din hardware, og del ledig regnekraft hvis du vil.", caps_h: "Hvad denne enhed kan", search_h: "Offline søgning", search_ph: "Søg i ATL-sider gemt på denne enhed", model_h: "Lokal model", chat_h: "Lokal chat (OpenAI-kompatibel)", engine_l: "Motor-URL", connect: "Forbind", chat_ph: "Spørg om arktiske ruter, havne, kapital…", send: "Send", privacy_h: "Privatliv", privacy_note: "Lokale veje sender aldrig din tekst væk fra enheden. Intet kører her uden din handling.", pay_h: "Maskinbetalbar adgang", back: "Tilbage til atlas", devices_h: "Hvor edge-laget passer", devices_lede: "Hver moderne enhedsklasse kører en del af intelligensen lokalt. Denne side undersøger, hvad din faktisk kan, og siger, hvor ATL kører på hver klasse i stedet for at antage, at alt sker i skyen." },
  fi: { title: "Reunalaskenta — ATL-äly omalla laitteellasi", lede: "Local-first-kerros: hae sivustoa offline-tilassa, aja pieni malli laitteellasi ja jaa vapaata laskentatehoa halutessasi.", caps_h: "Mitä tämä laite osaa", search_h: "Offline-haku", search_ph: "Hae tälle laitteelle tallennetuilta ATL-sivuilta", model_h: "Paikallinen malli", chat_h: "Paikallinen chat (OpenAI-yhteensopiva)", engine_l: "Moottorin URL", connect: "Yhdistä", chat_ph: "Kysy arktisista reiteistä, satamista, pääomasta…", send: "Lähetä", privacy_h: "Yksityisyys", privacy_note: "Paikalliset polut eivät koskaan lähetä tekstiäsi laitteen ulkopuolelle. Täällä ei tapahdu mitään ilman sinun toimintaasi.", pay_h: "Koneellisesti maksettava pääsy", back: "Takaisin atlakseen", devices_h: "Mihin reunakerros sopii", devices_lede: "Jokainen nykyaikainen laiteluokka ajaa osan älystä paikallisesti. Tämä sivu testaa, mitä sinun laitteesi oikeasti osaa, ja kertoo, missä ATL toimii kullakin luokalla sen sijaan, että olettaisi kaiken tapahtuvan pilvessä." },
  sv: { title: "Edge-datorer — ATL-intelligens på din egen enhet", lede: "Ett local-first-lager: sök på sajten offline, kör en liten modell på din hårdvara och dela ledig beräkningskraft om du vill.", caps_h: "Vad den här enheten kan", search_h: "Offlinesökning", search_ph: "Sök bland ATL-sidor som sparats på enheten", model_h: "Lokal modell", chat_h: "Lokal chatt (OpenAI-kompatibel)", engine_l: "Motor-URL", connect: "Anslut", chat_ph: "Fråga om arktiska rutter, hamnar, kapital…", send: "Skicka", privacy_h: "Integritet", privacy_note: "Lokala vägar skickar aldrig din text utanför enheten. Inget körs här utan din åtgärd.", pay_h: "Maskinbetalbar åtkomst", back: "Tillbaka till atlasen", devices_h: "Var edge-lagret passar", devices_lede: "Varje modern enhetsklass kör en del av intelligensen lokalt. Den här sidan undersöker vad din faktiskt klarar och berättar var ATL körs på varje klass i stället för att anta att allt sker i molnet." },
  nb: { title: "Edge-databehandling — ATL-intelligens på din egen enhet", lede: "Et local-first-lag: søk på nettstedet offline, kjør en liten modell på maskinvaren din, og del ledig regnekraft hvis du vil.", caps_h: "Hva denne enheten kan", search_h: "Offlinesøk", search_ph: "Søk i ATL-sider lagret på denne enheten", model_h: "Lokal modell", chat_h: "Lokal chat (OpenAI-kompatibel)", engine_l: "Motor-URL", connect: "Koble til", chat_ph: "Spør om arktiske ruter, havner, kapital…", send: "Send", privacy_h: "Personvern", privacy_note: "Lokale veier sender aldri teksten din ut av enheten. Ingenting kjøres her uten din handling.", pay_h: "Maskinbetalbar tilgang", back: "Tilbake til atlaset", devices_h: "Hvor edge-laget passer", devices_lede: "Hver moderne enhetsklasse kjører en del av intelligensen lokalt. Denne siden sjekker hva din faktisk kan, og sier hvor ATL kjører på hver klasse i stedet for å anta at alt skjer i skyen." },
  is: { title: "Jaðartölvun — ATL-greind á eigin tæki", lede: "Staðfyrst lag: leitaðu á vefnum án nettengingar, keyrðu lítið líkan á þínum vélbúnaði og deildu lausu reikniafli ef þú vilt.", caps_h: "Hvað þetta tæki getur", search_h: "Leit án nettengingar", search_ph: "Leita í ATL-síðum sem geymdar eru á þessu tæki", model_h: "Staðbundið líkan", chat_h: "Staðbundinn spjallþráður (OpenAI-samhæfur)", engine_l: "Vefslóð vélar", connect: "Tengja", chat_ph: "Spyrðu um norðurslóðaleiðir, hafnir, fjármagn…", send: "Senda", privacy_h: "Friðhelgi", privacy_note: "Staðbundnar leiðir senda aldrei textann þinn frá tækinu. Ekkert keyrir hér án aðgerðar frá þér.", pay_h: "Aðgangur greiðanlegur af vél", back: "Til baka á atlasið", devices_h: "Hvar jaðarlagið á heima", devices_lede: "Hver nútíma tækjaflokkur keyrir hluta greindarinnar staðbundið. Þessi síða prófar hvað tækið þitt getur raunverulega og segir hvar ATL keyrir á hverjum flokki í stað þess að gera ráð fyrir að allt gerist í skýinu." },
};

/* Device classes of the 2026 compute frontier (operator brief, 2026-12-14).
   `shape` is the class profile, `atl` what this edge layer actually does there,
   `fits` is a capability band -- never a claim about a named product. The real
   numbers for the visitor's own device come from detectCapabilities(). */
type DevClass = { id: string; no: string; name: string; shape: string; atl: string; fits: Array<[string, boolean]> };
const DEV_CLASSES: DevClass[] = [
  { id: "phone", no: "01", name: "Phone", shape: "SoC with an NPU fused into the GPU · shared LPDDR5X memory · neural accelerators in the GPU cores", atl: "Offline search and a small chat model; the index lives in IndexedDB. Sharing spare cycles works but is battery-bound.", fits: [["search", true], ["index", true], ["chat 0.5-3B", true], ["share", true]] },
  { id: "tablet", no: "02", name: "Tablet / spatial", shape: "Tablet-class SoC, or a dual-chip headset pipeline · unified memory · on-device inference", atl: "Everything a phone does with a bigger memory floor: mid-size models and a fuller offline index fit.", fits: [["search", true], ["index", true], ["chat 3-7B", true], ["share", true]] },
  { id: "laptop", no: "03", name: "Laptop", shape: "Many-core CPU/GPU · a ~50 TOPS NPU is common · large unified memory", atl: "The comfortable target: full index, larger chat models and embeddings without touching the network.", fits: [["search", true], ["index", true], ["chat 7-13B", true], ["share", true]] },
  { id: "handheld", no: "04", name: "Handheld", shape: "Laptop silicon in a controller shell · unified memory up to 128 GB on the top SKUs", atl: "A local-AI node like a laptop: the same page, the same index, the same engine URL.", fits: [["search", true], ["index", true], ["chat 7-13B", true], ["share", true]] },
  { id: "hub", no: "05", name: "Home hub", shape: "Embedded datacenter-class GPU · 128 GB LPDDR5X · thousands of FP4 TFLOPS", atl: "Run the engine here and point the other devices' chat at it: one model, many screens, nothing leaving the house.", fits: [["search", true], ["index", true], ["chat 13B+", true], ["host", true]] },
  { id: "audio", no: "06", name: "Audio / wearables", shape: "In-memory-compute audio chips · tiny watch NPUs · no usable browser", atl: "Not a target for this page: no screen, no chat UI. The phone or hub that pairs with it does the work.", fits: [["search", false], ["chat", false], ["share", false]] },
  { id: "tv", no: "07", name: "TV", shape: "AI processor with a fast NPU · a browser driven by a remote control", atl: "Reading and offline search work; chat only if an engine is reachable on the network. Background tabs are throttled, so do not contribute from here.", fits: [["search", true], ["chat via LAN", true], ["share", false]] },
  { id: "router", no: "08", name: "Router", shape: "Independent NPU · often a container environment · no user-facing browser", atl: "Host the local engine or the index on the LAN and every device's chat points at it. No page of its own.", fits: [["host", true], ["search", false], ["chat", false]] },
];

function devCards(): string {
  return DEV_CLASSES.map((d) => `<article class="dev" data-device="${d.id}">
  <h3><span class="dev-no">${d.no}</span>${esc(d.name)}</h3>
  <p class="dev-shape">${esc(d.shape)}</p>
  <p>${esc(d.atl)}</p>
  <div class="fits">${d.fits.map(([k, on]) => `<span class="fit" data-on="${on ? "yes" : "no"}">${esc(k)}</span>`).join("")}</div>
</article>`).join("\n");
}
const t = (l: string): Copy => ({ ...EN, ...(L10N[l] || {}) });

/* Client-side status strings (public/edge/edge-client.js reads #ec-strings). */
const UEN: Record<string, string> = {
  no_corpus: "No local corpus embedded on this page.",
  no_match: "No local match.",
  connecting: "Connecting…",
  connected: "Connected: {n} model(s) on {url}",
  no_engine: "No local engine at {url} ({err}). Start one (QVAC, WebLLM, llama.cpp, Ollama) or paste its URL.",
  connect_first: "Connect a local engine first.",
  ready: "Ready. Search works offline; chat needs a local engine you point at.",
};
const U10N: Record<string, Record<string, string>> = {
  ru: { no_corpus: "На этой странице нет локального корпуса.", no_match: "Локальных совпадений нет.", connecting: "Подключение…", connected: "Подключено: моделей {n} на {url}", no_engine: "Локальный движок на {url} не отвечает ({err}). Запустите QVAC, WebLLM, llama.cpp или Ollama либо вставьте его адрес.", connect_first: "Сначала подключите локальный движок.", ready: "Готово. Поиск работает офлайн; чату нужен локальный движок, который вы укажете." },
  zh: { no_corpus: "此页面未内置本地语料。", no_match: "本地没有匹配结果。", connecting: "正在连接…", connected: "已连接：{url} 上有 {n} 个模型", no_engine: "在 {url} 未发现本地引擎（{err}）。请启动 QVAC、WebLLM、llama.cpp 或 Ollama，或粘贴其地址。", connect_first: "请先连接本地引擎。", ready: "就绪。搜索可离线使用；对话需要一个由你指定的本地引擎。" },
  ja: { no_corpus: "このページにはローカルコーパスが埋め込まれていません。", no_match: "ローカルに一致する項目はありません。", connecting: "接続中…", connected: "接続済み: {url} に {n} 個のモデル", no_engine: "{url} にローカルエンジンがありません（{err}）。QVAC、WebLLM、llama.cpp、Ollama を起動するか URL を貼り付けてください。", connect_first: "先にローカルエンジンへ接続してください。", ready: "準備完了。検索はオフラインで動作し、チャットには指定したローカルエンジンが必要です。" },
  ko: { no_corpus: "이 페이지에는 로컬 코퍼스가 포함되어 있지 않습니다.", no_match: "로컬 일치 항목이 없습니다.", connecting: "연결 중…", connected: "연결됨: {url}에서 모델 {n}개", no_engine: "{url}에 로컬 엔진이 없습니다({err}). QVAC, WebLLM, llama.cpp, Ollama를 실행하거나 URL을 붙여넣으세요.", connect_first: "먼저 로컬 엔진을 연결하세요.", ready: "준비됨. 검색은 오프라인으로 작동하며, 채팅에는 지정한 로컬 엔진이 필요합니다." },
  el: { no_corpus: "Αυτή η σελίδα δεν περιέχει τοπικό σώμα κειμένων.", no_match: "Καμία τοπική αντιστοίχιση.", connecting: "Σύνδεση…", connected: "Συνδέθηκε: {n} μοντέλα στο {url}", no_engine: "Δεν βρέθηκε τοπική μηχανή στο {url} ({err}). Ξεκινήστε QVAC, WebLLM, llama.cpp ή Ollama ή επικολλήστε τη διεύθυνσή της.", connect_first: "Συνδέστε πρώτα μια τοπική μηχανή.", ready: "Έτοιμο. Η αναζήτηση λειτουργεί εκτός σύνδεσης· η συνομιλία χρειάζεται τοπική μηχανή που θα ορίσετε." },
  de: { no_corpus: "Auf dieser Seite ist kein lokaler Korpus eingebettet.", no_match: "Kein lokaler Treffer.", connecting: "Verbinden…", connected: "Verbunden: {n} Modell(e) auf {url}", no_engine: "Keine lokale Engine unter {url} ({err}). Starte QVAC, WebLLM, llama.cpp oder Ollama oder füge die URL ein.", connect_first: "Zuerst eine lokale Engine verbinden.", ready: "Bereit. Die Suche funktioniert offline; der Chat braucht eine lokale Engine, die du angibst." },
  nl: { no_corpus: "Deze pagina bevat geen lokaal corpus.", no_match: "Geen lokale match.", connecting: "Verbinden…", connected: "Verbonden: {n} model(len) op {url}", no_engine: "Geen lokale engine op {url} ({err}). Start QVAC, WebLLM, llama.cpp of Ollama, of plak de URL.", connect_first: "Verbind eerst een lokale engine.", ready: "Gereed. Zoeken werkt offline; chat heeft een lokale engine nodig die je aanwijst." },
  fr: { no_corpus: "Aucun corpus local n'est intégré à cette page.", no_match: "Aucune correspondance locale.", connecting: "Connexion…", connected: "Connecté : {n} modèle(s) sur {url}", no_engine: "Aucun moteur local sur {url} ({err}). Lancez QVAC, WebLLM, llama.cpp ou Ollama, ou collez son URL.", connect_first: "Connectez d'abord un moteur local.", ready: "Prêt. La recherche fonctionne hors ligne ; le chat nécessite un moteur local que vous désignez." },
  es: { no_corpus: "Esta página no incluye un corpus local.", no_match: "Sin coincidencias locales.", connecting: "Conectando…", connected: "Conectado: {n} modelo(s) en {url}", no_engine: "No hay motor local en {url} ({err}). Inicia QVAC, WebLLM, llama.cpp u Ollama, o pega su URL.", connect_first: "Conecta primero un motor local.", ready: "Listo. La búsqueda funciona sin conexión; el chat necesita un motor local que indiques." },
  it: { no_corpus: "Questa pagina non include un corpus locale.", no_match: "Nessuna corrispondenza locale.", connecting: "Connessione…", connected: "Connesso: {n} modello/i su {url}", no_engine: "Nessun motore locale su {url} ({err}). Avvia QVAC, WebLLM, llama.cpp o Ollama, oppure incolla il suo URL.", connect_first: "Connetti prima un motore locale.", ready: "Pronto. La ricerca funziona offline; la chat richiede un motore locale che indichi tu." },
  pt: { no_corpus: "Esta página não inclui um corpus local.", no_match: "Sem correspondências locais.", connecting: "A ligar…", connected: "Ligado: {n} modelo(s) em {url}", no_engine: "Não há motor local em {url} ({err}). Inicie QVAC, WebLLM, llama.cpp ou Ollama, ou cole o URL.", connect_first: "Ligue primeiro um motor local.", ready: "Pronto. A pesquisa funciona offline; o chat precisa de um motor local que indique." },
  tr: { no_corpus: "Bu sayfada yerel derlem gömülü değil.", no_match: "Yerel eşleşme yok.", connecting: "Bağlanıyor…", connected: "Bağlandı: {url} üzerinde {n} model", no_engine: "{url} adresinde yerel motor yok ({err}). QVAC, WebLLM, llama.cpp veya Ollama başlatın ya da URL'sini yapıştırın.", connect_first: "Önce bir yerel motor bağlayın.", ready: "Hazır. Arama çevrimdışı çalışır; sohbet için belirttiğiniz yerel motor gerekir." },
  ar: { no_corpus: "لا يوجد متن محلي مضمّن في هذه الصفحة.", no_match: "لا تطابق محلي.", connecting: "جارٍ الاتصال…", connected: "تم الاتصال: {n} نموذج على {url}", no_engine: "لا يوجد محرك محلي على {url} ({err}). شغّل QVAC أو WebLLM أو llama.cpp أو Ollama أو الصق عنوانه.", connect_first: "اتصل بمحرك محلي أولاً.", ready: "جاهز. يعمل البحث دون اتصال، وتحتاج المحادثة إلى محرك محلي تحدده أنت." },
  hi: { no_corpus: "इस पृष्ठ में कोई स्थानीय कॉर्पस शामिल नहीं है।", no_match: "कोई स्थानीय मिलान नहीं।", connecting: "कनेक्ट हो रहा है…", connected: "कनेक्ट हुआ: {url} पर {n} मॉडल", no_engine: "{url} पर कोई स्थानीय इंजन नहीं ({err})। QVAC, WebLLM, llama.cpp या Ollama चलाएँ या उसका URL चिपकाएँ।", connect_first: "पहले स्थानीय इंजन कनेक्ट करें।", ready: "तैयार। खोज ऑफ़लाइन चलती है; चैट के लिए आपके द्वारा बताया गया स्थानीय इंजन चाहिए।" },
  vi: { no_corpus: "Trang này không nhúng kho dữ liệu cục bộ.", no_match: "Không có kết quả khớp cục bộ.", connecting: "Đang kết nối…", connected: "Đã kết nối: {n} mô hình trên {url}", no_engine: "Không có công cụ cục bộ tại {url} ({err}). Hãy chạy QVAC, WebLLM, llama.cpp hoặc Ollama, hoặc dán URL của nó.", connect_first: "Hãy kết nối công cụ cục bộ trước.", ready: "Sẵn sàng. Tìm kiếm chạy ngoại tuyến; trò chuyện cần công cụ cục bộ do bạn chỉ định." },
  id: { no_corpus: "Halaman ini tidak menyertakan korpus lokal.", no_match: "Tidak ada kecocokan lokal.", connecting: "Menghubungkan…", connected: "Terhubung: {n} model di {url}", no_engine: "Tidak ada mesin lokal di {url} ({err}). Jalankan QVAC, WebLLM, llama.cpp, atau Ollama, atau tempel URL-nya.", connect_first: "Hubungkan mesin lokal terlebih dahulu.", ready: "Siap. Pencarian berjalan offline; obrolan memerlukan mesin lokal yang Anda tentukan." },
  da: { no_corpus: "Denne side indeholder ikke et lokalt korpus.", no_match: "Ingen lokale match.", connecting: "Forbinder…", connected: "Forbundet: {n} model(ler) på {url}", no_engine: "Ingen lokal motor på {url} ({err}). Start QVAC, WebLLM, llama.cpp eller Ollama, eller indsæt dens URL.", connect_first: "Forbind en lokal motor først.", ready: "Klar. Søgning virker offline; chat kræver en lokal motor, du peger på." },
  fi: { no_corpus: "Tälle sivulle ei ole upotettu paikallista aineistoa.", no_match: "Ei paikallista osumaa.", connecting: "Yhdistetään…", connected: "Yhdistetty: {n} mallia osoitteessa {url}", no_engine: "Paikallista moottoria ei löytynyt osoitteesta {url} ({err}). Käynnistä QVAC, WebLLM, llama.cpp tai Ollama tai liitä sen URL.", connect_first: "Yhdistä ensin paikallinen moottori.", ready: "Valmis. Haku toimii offline-tilassa; chat tarvitsee paikallisen moottorin, jonka osoitat." },
  sv: { no_corpus: "Den här sidan innehåller inget lokalt korpus.", no_match: "Ingen lokal träff.", connecting: "Ansluter…", connected: "Ansluten: {n} modell(er) på {url}", no_engine: "Ingen lokal motor på {url} ({err}). Starta QVAC, WebLLM, llama.cpp eller Ollama, eller klistra in dess URL.", connect_first: "Anslut en lokal motor först.", ready: "Klar. Sökningen fungerar offline; chatten kräver en lokal motor som du pekar ut." },
  nb: { no_corpus: "Denne siden inneholder ikke et lokalt korpus.", no_match: "Ingen lokale treff.", connecting: "Kobler til…", connected: "Tilkoblet: {n} modell(er) på {url}", no_engine: "Ingen lokal motor på {url} ({err}). Start QVAC, WebLLM, llama.cpp eller Ollama, eller lim inn URL-en.", connect_first: "Koble til en lokal motor først.", ready: "Klar. Søk fungerer offline; chat krever en lokal motor du peker på." },
  is: { no_corpus: "Þessi síða inniheldur ekkert staðbundið textasafn.", no_match: "Engin staðbundin samsvörun.", connecting: "Tengist…", connected: "Tengt: {n} líkön á {url}", no_engine: "Engin staðbundin vél á {url} ({err}). Ræstu QVAC, WebLLM, llama.cpp eða Ollama, eða límdu slóðina.", connect_first: "Tengdu staðbundna vél fyrst.", ready: "Tilbúið. Leitin virkar án nettengingar; spjallið þarf staðbundna vél sem þú tilgreinir." },
};
const u = (l: string): Record<string, string> => ({ ...UEN, ...(U10N[l] || {}) });
const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pre = (l: string) => (l === "en" ? "" : `/${l}`);

/* ---------------- local model ladder (single source: public/slm/manifest.json) ---------------- */
type LadderRow = { tier: string; minMemoryGB: number; model: { family: string; size: string; note?: string } };
let LADDER: LadderRow[] = [];
try {
  const manifest = JSON.parse(readFileSync(new URL("../../public/slm/manifest.json", import.meta.url), "utf8"));
  LADDER = Array.isArray(manifest.ladder) ? manifest.ladder : [];
} catch {
  LADDER = [];
}
/* ---------------- local NMT engines (single source: data/qvac-nmt-catalog.json) ---------------- */
type NmtEngine = { name: string; type: string; languages: number; capacity: number; footprint: string; hardware: string };
let NMT: { engines: NmtEngine[]; capacity: number } = { engines: [], capacity: 0 };
try {
  const cat = JSON.parse(readFileSync(new URL("../../data/qvac-nmt-catalog.json", import.meta.url), "utf8"));
  const engines: NmtEngine[] = (Array.isArray(cat.engines) ? cat.engines : []).map((e: any) => ({
    name: String(e.name || e.id || ""),
    type: String(e.type || ""),
    languages: Array.isArray(e.languages) ? e.languages.length : 0,
    capacity: Number(e.language_count) || (Array.isArray(e.languages) ? e.languages.length : 0),
    footprint: String(e.footprint || ""),
    hardware: String(e.hardware || ""),
  }));
  NMT = { engines, capacity: engines.reduce((m, e) => Math.max(m, e.capacity), 0) };
} catch {
  NMT = { engines: [], capacity: 0 };
}

/* ---------------- embedded corpus for offline search ---------------- */
type Doc = { id: string; title: string; url: string; text: string };
const PAGES: Doc[] = [
  { id: "home", title: "ArcticTradeLanes.com", url: "/", text: "Arctic GIS OSINT atlas of ports, lanes, cities, programmes, shipyards and industry sites for the Northern Sea Route and the Polar Silk Road. EPSG:3996 polar map, 22 languages, free GeoJSON." },
  { id: "atlas", title: "Arctic economic atlas", url: "/arctic-economic-atlas", text: "155 ports, 27 lanes, 109 industry sites, 69 shipyards, 713 programmes, 103 cities and 51 tankers on an EPSG:3996 polar projection with live GeoJSON export." },
  { id: "people-map", title: "People map", url: "/people-map", text: "Server-rendered map of Arctic people, organisations and gatherings with deep links, keyboard parity and polar position (DMS, km north of the Arctic Circle)." },
  { id: "arctic-capital", title: "Arctic capital 2026", url: "/arctic-capital", text: "Q4 2026 Arctic commercial roster: 8 people, 13 organisations, 9 liquidity events, 4 ports. NSR 2026 scoreboard: 175 voyages, 126 vessels, 6.29 Mt transit, over 41 Mt total. Every row carries a VERIFIED, LIKELY or UNVERIFIED label and its sources." },
  { id: "dp-world", title: "DP World port network", url: "/dp-world", content: "", text: "76 DP World terminals and logistics parks, 14 rail intermodal nodes, 48-country coverage and 1,595 shipping-line services, geocoded from OSM and DP World's published map data." },
  { id: "pricing", title: "Pricing", url: "/pricing", text: "Free atlas lookups, x402 route intelligence at 5 USDC on Base via Bankr, 149 USDC corridor sponsorship, 49 USD per month enterprise feed and dataset licensing." },
  { id: "x402-pay", title: "x402 payment", url: "/x402/pay", text: "Pay 5.00 USDC on Base through Bankr, attach the x402-payment header, unlock the corridor payload and receive a localised receipt. Local currency figures are reference only; the charge is always 5.00 USDC." },
  { id: "join", title: "Join", url: "/join", text: "Commercial entry point in 22 languages: six reasons to work with ATL, country cards, and the price ladder from 5 USDC route intel to corridor sponsorship." },
  { id: "contribute", title: "Contribute", url: "/contribute", text: "Submit a source tip, correction or partnership note. Offline drafts are queued and replayed; every submission gets a reference id and a status lookup." },
  { id: "greece", title: "Capital Link Greece forum", url: "/radar/capital-link-invest-in-greece-forum-2026", text: "Greek maritime capital event page: 91 organiser-listed speakers with portraits, cities and organisations, plus an Arctic-proven capital block naming only fleets with a public Arctic record." },
  { id: "shipping", title: "Capital Link shipping webinar series", url: "/radar/capital-link-shipping-webinar-series-2026", text: "Shipping webinar series dossier in English, Greek and Norwegian." },
  { id: "proof", title: "Proof of Talk Abu Dhabi", url: "/radar/proof-of-talk-abu-dhabi-2026", text: "Abu Dhabi digital-asset gathering dossier with a venue map and x402 unlock in AED-first display." },
  { id: "china", title: "China Polar Silk Road", url: "/china-polar-silk-road", text: "Polar Silk Road intelligence: Chinese Arctic shipping capacity, ice-container tonnage and NSR transit windows against public records." },
  { id: "funding", title: "Arctic funding programmes", url: "/funding", text: "Public Arctic funding programmes and calls, with dates and sources, as a CSV and a page." },
  { id: "collaborate", title: "Collaborate", url: "/collaborate", text: "Partner with ATL on RU, CA-AK and KR-JP-CN corridors: open GIS OSINT, machine-payable APIs, corridor intelligence and USDC settlement." },
  { id: "advertise", title: "Advertise", url: "/advertise", text: "Sponsored rows, corridor sponsorship and audience placement on the atlas and people map." },
  { id: "edge", title: "Edge compute", url: "/edge", text: "Local-first layer: on-device capability probe, offline search over this site's corpus, an OpenAI-compatible chat that connects only to engines you run yourself, and opt-in compute sharing." },
  { id: "llms", title: "llms.txt", url: "/llms.txt", text: "Machine-readable index of the site for agents: routes, feeds, pricing and contacts." },
];

function fieldNoteDocs(): Doc[] {
  try {
    const rows = JSON.parse(readFileSync(new URL("../../public/data/field-notes.json", import.meta.url), "utf8"));
    return (Array.isArray(rows) ? rows : []).slice(0, 40).map((r: Record<string, unknown>, i: number) => ({
      id: `field-${i}`,
      title: String(r.title || r.type || `Field note ${i + 1}`),
      url: "/contribute",
      text: String(r.details || r.summary || "").slice(0, 600),
    })).filter((d) => d.text.trim().length > 0);
  } catch {
    return [];
  }
}

/* ---------------- page ---------------- */
const CSS = `
:root{color-scheme:dark;--bg:#071018;--bg2:#0f2740;--ink:#e8eef4;--mut:#9fb3c8;--line:rgba(120,170,220,.22);--acc:#64b5f6;--ok:#81c784;--warn:#ffb74d}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:linear-gradient(160deg,var(--bg) 0%,var(--bg2) 45%,var(--bg) 100%);color:var(--ink);min-height:100vh;line-height:1.6}
a{color:var(--acc)}
.wrap{max-width:920px;margin:0 auto;padding:26px 18px 64px}
header.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:24px}
.brand{font-weight:700;font-size:1.05rem;color:var(--ink);text-decoration:none}
nav{display:flex;gap:14px;font-size:.88rem;flex-wrap:wrap}
h1{font-size:clamp(1.55rem,4vw,2.15rem);line-height:1.25;margin-bottom:10px;background:linear-gradient(90deg,#64b5f6,#81c784);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.lede{color:var(--mut);max-width:70ch;margin-bottom:22px}
.card{background:rgba(12,28,44,.72);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:18px}
.card h2{font-size:1.02rem;margin-bottom:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.card p{color:var(--mut);font-size:.9rem}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.chip{border:1px solid var(--line);border-radius:999px;padding:5px 11px;font-size:.8rem;background:rgba(4,18,28,.6)}
.chip b{color:var(--mut);font-weight:600;margin-right:4px}
.chip[data-on="no"]{border-color:rgba(255,183,77,.4)}
#ec-link-sim .chip{cursor:pointer;font:inherit;font-size:.78rem;color:var(--ink)}
#ec-link-sim .chip[data-on="yes"]{border-color:rgba(100,181,246,.7);background:rgba(20,60,90,.6)}
.link-table{display:grid;gap:4px;margin-top:8px;font-size:.78rem;color:var(--mut)}
.link-row b{color:var(--ink);display:inline-block;min-width:4.6em}
.link-row[data-on="yes"]{color:var(--ink)}
.mut{color:var(--mut)}
.small{font-size:.8rem}
form.search{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
form.search input{flex:1 1 260px;min-width:0;background:#04121c;border:1px solid var(--line);border-radius:9px;color:var(--ink);padding:11px 12px;font:inherit}
button{font:inherit;cursor:pointer;border:0;border-radius:10px;padding:11px 18px;font-weight:650;color:#04121c;background:linear-gradient(90deg,#81c784,#64b5f6)}
button[disabled]{opacity:.55;cursor:not-allowed}
input[type=url]{background:#04121c;border:1px solid var(--line);border-radius:9px;color:var(--ink);padding:10px 11px;font:inherit;min-width:0}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.row input{flex:1 1 260px}
ol.results,ol#ec-results{list-style:none;display:grid;gap:10px;margin-top:12px}
ol#ec-results li{border-bottom:1px dashed var(--line);padding-bottom:9px}
ol#ec-results a{font-weight:650;text-decoration:none}
ol#ec-results p{font-size:.82rem;margin-top:2px}
select,textarea{background:#04121c;border:1px solid var(--line);border-radius:9px;color:var(--ink);padding:10px 11px;font:inherit;width:100%}
textarea{min-height:78px;resize:vertical;margin-top:8px}
#ec-log{display:grid;gap:8px;margin-top:12px}
.msg{border:1px solid var(--line);border-radius:10px;padding:9px 12px;font-size:.88rem;white-space:pre-wrap}
.msg.user{border-color:rgba(100,181,246,.45)}
.msg.bot{background:rgba(4,18,28,.55)}
#ec-status{font-size:.85rem;margin-top:6px}
#ec-status[data-kind=ok]{color:var(--ok)}
#ec-status[data-kind=warn]{color:var(--warn)}
#ec-contrib-status[data-kind=ok]{color:var(--ok)}
#ec-contrib-status[data-kind=warn]{color:var(--warn)}
#ec-contrib-log li{border-bottom:1px dashed var(--line);padding-bottom:6px}
code,kbd{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(4,18,28,.7);border:1px solid var(--line);border-radius:6px;padding:2px 6px;font-size:.82em;word-break:break-all}
table.ladder{width:100%;border-collapse:collapse;font-size:.84rem;margin-top:8px}
table.ladder th,table.ladder td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line)}
table.ladder th{color:var(--mut);font-weight:600}
.devices{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));margin-top:12px}
.dev{border:1px solid var(--line);border-radius:12px;padding:12px 13px;background:rgba(4,18,28,.5)}
.dev h3{font-size:.95rem;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.dev-no{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--acc);font-size:.78rem}
.dev p{font-size:.82rem;margin-top:6px}
.dev p.dev-shape{color:var(--mut);font-size:.78rem}
.dev.you{border-color:rgba(129,199,132,.65);box-shadow:inset 0 0 0 1px rgba(129,199,132,.35)}
.dev .fits{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px}
.fit{font-size:.72rem;border:1px solid var(--line);border-radius:999px;padding:2px 7px;color:var(--mut)}
.fit[data-on=yes]{border-color:rgba(129,199,132,.45);color:var(--ok)}
.fit[data-on=no]{opacity:.55;text-decoration:line-through}
.dev-you{margin-left:auto}
a.chip{text-decoration:none;color:var(--ink)}
a.chip:hover{border-color:rgba(100,181,246,.5)}
.langs{display:flex;flex-wrap:wrap;gap:6px 10px;font-size:.78rem;margin-top:14px}
.langs a{color:var(--mut);text-decoration:none}
.langs a[aria-current]{color:var(--ink);font-weight:700}
.foot{margin-top:30px;padding-top:16px;border-top:1px solid var(--line);color:var(--mut);font-size:.8rem;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
.badge{font-size:.72rem;border:1px solid var(--line);border-radius:999px;padding:2px 8px;color:var(--mut)}
:focus-visible{outline:3px solid #81c784;outline-offset:2px}
@media(max-width:640px){header.top nav a{min-height:44px;display:inline-flex;align-items:center}}
`;

function head(l: Lc, c: Copy): string {
  const canonical = `${SITE}${pre(l)}/edge`;
  const alts = LOCALES.map((x) => `<link rel="alternate" hreflang="${x}" href="${SITE}${pre(x)}/edge">`).join("\n");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: c.title,
    url: canonical,
    inLanguage: l,
    isPartOf: { "@type": "WebSite", name: "ArcticTradeLanes.com", url: SITE },
    description: c.lede,
  };
  return `<!DOCTYPE html>
<html lang="${l}"${l === "ar" ? ' dir="rtl"' : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.title)} · ArcticTradeLanes.com</title>
<meta name="description" content="${esc(c.lede)}">
<link rel="canonical" href="${canonical}">
${alts}
<link rel="alternate" hreflang="x-default" href="${SITE}/edge">
<meta name="ec-core-v" content="${EDGE_ASSET_V.core}">
<meta name="ec-queue-v" content="${EDGE_ASSET_V.queue}">
<link rel="alternate" type="application/json" href="/slm/manifest.json" title="Edge model manifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.lede)}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(c.title)}">
<meta name="twitter:description" content="${esc(c.lede)}">
${EDGE_HEAD}
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>`;
}

export function edgeComputePage(lang = "en"): Response {
  const l = (LOCALES as readonly string[]).includes(lang) ? (lang as Lc) : "en";
  const c = t(l);
  const p = pre(l);
  const docs = [...PAGES, ...fieldNoteDocs()];
  const corpus = JSON.stringify({ v: 1, docs }).replace(/</g, "\\u003c");
  const header = `x402:${PAY_WALLET}:5`;
  const pool = poolSnapshot();
  const poolChips = [
    `${pool.workers} workers / 24 h`,
    `${pool.tasks} verified jobs`,
    `${pool.credits} credits`,
    `${(pool.bytes / 1048576).toFixed(1)} MiB checked`,
    `${pool.integrity.confirmed} confirmed drift / ${pool.integrity.reports} reports`,
  ].map((x) => `<span class="chip">${esc(x)}</span>`).join("");
  const topRows = pool.top
    .slice(0, 5)
    .map((w, i) => `<li><span class="mut">${i + 1}.</span> <code>${esc(w.worker.slice(0, 8))}</code> ${w.credits} credits · ${w.tasks} jobs · ${esc(edgeTier(w.credits).label)} (24 h)</li>`)
    .join("");
  const tierLine = EDGE_TIERS.map((t) => `${esc(t.label)} ${t.min}`).join(" · ");
  const ladderRows = LADDER.map((row) => `<tr><td>${esc(row.tier)}</td><td>${esc(row.minMemoryGB)}+ GB</td><td>${esc(row.model?.family || "")} ${esc(row.model?.size || "")}${row.model?.note ? `<br><span class="mut small">${esc(row.model.note)}</span>` : ""}</td></tr>`).join("");
  const nmtRows = NMT.engines
    .map((e) => `<tr><td>${esc(e.name)}</td><td>${esc(e.type)}</td><td>${e.languages}</td><td>${esc(e.footprint)}</td><td>${esc(e.hardware)}</td></tr>`)
    .join("");

  return new Response(`${head(l, c)}
<body>
${EDGE_BOOT}
<div class="wrap">
<header class="top">
  <a class="brand" href="${p || "/"}">ArcticTradeLanes.com</a>
  <nav aria-label="Site">
    <a href="${p || "/"}">${esc(c.back)}</a>
    <a href="${p}/pricing">Pricing</a>
    <a href="${p}/x402/pay">x402</a>
    <a href="https://github.com/International-Arctic" rel="noopener">GitHub</a>
  </nav>
</header>

<main>
<h1>${esc(c.title)}</h1>
<p class="lede">${esc(c.lede)}</p>
<p class="small mut"><span class="badge">network: <span id="ec-net">…</span></span> <span id="ec-bench" lang="en"></span></p>
<p id="ec-status" lang="en" data-kind="info"></p>

<section class="card" aria-labelledby="h-caps">
  <h2 id="h-caps">${esc(c.caps_h)}</h2>
  <div class="chips" id="ec-caps"></div>
  <p id="ec-profile" class="small mut" lang="en"></p>
  <p class="small mut" lang="en">Probed in your browser. Memory is the browser's capped hint (often 8 GB), so the tier is a floor, not the real RAM. Nothing is uploaded.</p>
</section>

<section class="card" aria-labelledby="h-conn" id="ec-connectivity">
  <h2 id="h-conn">Connectivity <span class="badge">online · offline</span></h2>
  <div class="chips" id="ec-conn" aria-live="polite"></div>
  <div class="chips" id="ec-link-sim" aria-label="Simulate a link"></div>
  <div class="link-table" id="ec-link-table" aria-live="polite"></div>
  <p class="small mut" lang="en">The same page is built for a 3G phone and a 5G hub: the retrieval budget follows the measured device and the network (<code>effectiveType</code>, RTT, save-data, offline), and the index keeps answering with the network off. Satellite links are simulated alongside the terrestrial ones -- LEO at ~50 ms round trip, GEO at ~600 ms, narrowband direct-to-cell, and the 6G IMT-2030 target -- because latency, not bandwidth, is what changes the budget. On a slow link the work happens locally instead of downloading more.</p>
</section>

<section class="card" aria-labelledby="h-pair" id="ec-pair">
  <h2 id="h-pair">Across your devices</h2>
  <p class="small mut" lang="en">One engine, many screens. Point this page at an OpenAI-compatible engine on your network (a phone, a laptop or a home hub) and the same index answers on every device you open it on. A home hub or a router container can host the engine and the index; phones, tablets and TVs join as clients on the same LAN. This device: <code id="ec-device">…</code>.</p>
  <div class="row">
    <input id="ec-pair-link" type="text" readonly aria-label="Handoff link">
    <button id="ec-pair-copy" type="button">Copy handoff link</button>
  </div>
  <p class="small mut" lang="en">Open the link on another device on the same network: it pre-fills the engine URL. Nothing is uploaded; the link only carries the address you typed.</p>
</section>

<section class="card" aria-labelledby="h-devices" id="ec-devices">
  <h2 id="h-devices">${esc(c.devices_h)}</h2>
  <p>${esc(c.devices_lede)}</p>
  <div class="devices" lang="en">
${devCards()}
  </div>
  <div class="row" style="margin-top:14px">
    <button id="ec-install" type="button" hidden>Install ATL as an app</button>
    <a class="chip" href="/offline.html">Offline page</a>
    <a class="chip" href="${p}/contribute">Contribute a source</a>
    <a class="chip" href="/sitemap-edge.xml">Locales</a>
  </div>
  <p class="small mut" lang="en" style="margin-top:10px">Class profiles summarise the 2026 device frontier as described by the operator; the numbers for your own device come from the browser probe above, not from this list.</p>
</section>

<section class="card" aria-labelledby="h-search">
  <h2 id="h-search">${esc(c.search_h)}</h2>
  <form class="search" id="ec-search" role="search">
    <input id="ec-q" type="search" autocomplete="off" placeholder="${esc(c.search_ph)}" aria-label="${esc(c.search_ph)}">
    <button type="submit">${esc(c.search_h)}</button>
  </form>
  <ol id="ec-results"></ol>
  <p class="small mut" lang="en">The index is built in this browser and kept in IndexedDB; it keeps working with the network off. Paid data is not included in the local corpus.</p>
</section>

<section class="card" aria-labelledby="h-model">
  <h2 id="h-model">${esc(c.model_h)}</h2>
  <p><strong id="ec-model-pick">…</strong></p>
  <p class="small mut" id="ec-model-why" lang="en"></p>
  ${ladderRows ? `<table class="ladder"><thead><tr><th>Tier</th><th>Memory floor</th><th>Model</th></tr></thead><tbody>${ladderRows}</tbody></table>` : ""}
  <p class="small mut" lang="en">No weights are bundled with this page. The manifest (<a href="/slm/manifest.json">/slm/manifest.json</a>) names the fits; weights come from Hugging Face as the primary source, Pirate Face magnets for checksum-verified permanence, or a QVAC peer. Download only what you choose.</p>
</section>

<section class="card" aria-labelledby="h-chat">
  <h2 id="h-chat">${esc(c.chat_h)}</h2>
  <div class="row">
    <label class="small mut" for="ec-engine">${esc(c.engine_l)}</label>
    <input id="ec-engine" type="url" inputmode="url" spellcheck="false" placeholder="http://127.0.0.1:8080/v1">
    <button id="ec-connect" type="button">${esc(c.connect)}</button>
  </div>
  <p class="small mut" style="margin-top:8px"><label for="ec-models">Model</label></p>
  <select id="ec-models" aria-label="Model"></select>
  <div id="ec-log" aria-live="polite"></div>
  <textarea id="ec-prompt" placeholder="${esc(c.chat_ph)}"></textarea>
  <div class="row" style="margin-top:8px">
    <button id="ec-send" type="button" disabled>${esc(c.send)}</button>
    <span class="small mut" lang="en">Ctrl/Cmd + Enter</span>
  </div>
  <p class="small mut" lang="en">Works with any OpenAI-compatible engine you run: QVAC's local HTTP server, WebLLM, llama.cpp, Ollama, LM Studio or a peer on your own network. The page never ships an API key and never calls a cloud provider by itself.</p>
</section>

<section class="card" aria-labelledby="h-priv">
  <h2 id="h-priv">${esc(c.privacy_h)}</h2>
  <p>${esc(c.privacy_note)}</p>
  <p class="small mut" lang="en">No third-party script, font or tracker is loaded by this page. Searches stay in IndexedDB. Chat text goes only to the engine URL you type. You can clear the local index from your browser's site-data settings at any time.</p>
</section>

<section class="card" aria-labelledby="h-langs">
  <h2 id="h-langs">${esc(c.langs_h)}</h2>
  <p class="small mut" lang="en">Local translation engines declared in the catalog: ${NMT.engines.length} · locales served on this page: ${LOCALES.length} · catalog capacity: ${NMT.capacity} languages (English pivot, so N-1 pairs, not N²).</p>
  ${nmtRows ? `<table class="ladder"><thead><tr><th>Engine</th><th>Type</th><th>Languages</th><th>Footprint</th><th>Hardware</th></tr></thead><tbody>${nmtRows}</tbody></table>` : ""}
  <p class="small mut" lang="en">Every language pack is a declaration, not proof that weights are downloaded: translation runs on the device you are using, and a new locale needs its pack plus one catalog line. The language-packs CI gate refuses a locale that loses its engine. Catalog: <code>data/qvac-nmt-catalog.json</code> · plan: <a href="https://github.com/International-Arctic/Arctic-Trade-Lanes" rel="noopener">the open repository</a> · locale list: <a href="/sitemap-edge.xml">/sitemap-edge.xml</a>.</p>
</section>

<section class="card" aria-labelledby="h-contrib" id="atlx-hw">
  <h2 id="h-contrib">Contribute hardware <span class="badge">opt-in</span></h2>
  <p class="small mut" lang="en">Lend this tab's spare cycles to the platform. Jobs are tiny and deterministic: hashing chunks of public ATL assets for the integrity audit, scanning language packs for strings that are still English, and counting DP World map pins inside one bounding box. A chunk that does not match the origin is reported as a drift finding, never credited. The server re-computes every answer before crediting it, and each verified job returns a receipt.</p>
  <p class="small mut" lang="en">A two-way exchange, for people and AI agents alike: you lend spare compute, the platform gets verified QA work on its own public data, and you get ledgered credits, a receipt per job and tier recognition back. No private data is requested and nothing is sold. Agents can join the same pool programmatically: <code>POST /api/edge/pool/join</code>, then <code>/pool/next</code> and <code>/pool/result</code> with the returned token.</p>
  <div class="chips" aria-label="Pool in the last 24 hours">${poolChips}</div>
${tierLine ? `  <p class="small mut" lang="en">Contributor ladder (credits per browser): ${tierLine}. Tiers are recognition only; nothing pays out.</p>` : ""}
${topRows ? `  <div style="margin-top:10px"><p class="small mut" lang="en">Top contributors, last 24 h (the worker id is random and local to one browser):</p><ol class="small mut" style="margin-left:18px">${topRows}</ol></div>` : ""}
  <div class="row" style="margin-top:12px">
    <button id="ec-contrib-start" type="button">Start contributing</button>
    <button id="ec-contrib-stop" type="button" disabled>Stop</button>
  </div>
  <p id="ec-contrib-status" class="small" data-kind="info" lang="en">Idle. Nothing runs until you press Start.</p>
  <p id="ec-contrib-counts" class="small mut" lang="en">This browser: 0 verified jobs · 0 B checked · 0 credits · not joined yet</p>
  <ol id="ec-contrib-log" class="small mut" style="list-style:none;display:grid;gap:6px;margin-top:8px"></ol>
  <p class="small mut" lang="en" style="margin-top:10px">Credits are recognition on the public ledger, not money (2 per asset chunk, 5 per language pack, 3 per pin box, capped at 300 per worker per hour). Paid work stays on the x402 rail. <a href="${p}/contribute">Contribute a source</a> · <a href="https://github.com/International-Arctic" rel="noopener">github.com/International-Arctic</a></p>
</section>

<section class="card" aria-labelledby="h-pay">
  <h2 id="h-pay">${esc(c.pay_h)}</h2>
  <p class="small mut" lang="en">Paid corridor intelligence settles on the x402 rail at 5.00 USDC on Base. Send the header:</p>
  <p style="margin:6px 0"><code>${esc(header)}</code></p>
  <p class="small mut" lang="en">The local features on this page are free and never ask for payment. <a href="${p}/x402/pay">Open the x402 pay sheet</a>.</p>
</section>
</main>

<footer class="foot">
  <span>© 2026 ArcticTradeLanes.com · $ATL</span>
  <span><a href="${p}/pricing">Pricing</a> · <a href="${p}/join">Join</a> · <a href="${p}/contribute">Contribute</a></span>
</footer>
<nav class="langs" aria-label="Languages">
${LOCALES.map((x) => `<a href="${pre(x)}/edge" hreflang="${x}" lang="${x}"${x === l ? " aria-current=\"page\"" : ""}>${esc(LOCALE_NAMES[x])}</a>`).join("")}
</nav>
</div>
<script type="application/json" id="ec-corpus">${corpus}</script>
<script type="application/json" id="ec-strings">${JSON.stringify(u(l)).replace(/</g, "\\u003c")}</script>
<script type="module" src="/edge/edge-client.js?v=${EDGE_ASSET_V.client}"></script>
<script type="module" src="/edge/edge-contrib.js?v=${EDGE_ASSET_V.contrib}"></script>
</body>
</html>`, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}

export function edgeSitemap(): Response {
  // Bump when /edge copy, tools or the contribution card change; a sitemap lastmod
  // must mark a real change, so it is not the request date.
  const EDGE_LAST_MOD = "2026-12-14";
  const urls = LOCALES.map((l) => {
    const alts = [...LOCALES.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${SITE}${pre(x)}/edge"/>`), `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/edge"/>`].join("\n");
    return `  <url>\n    <loc>${SITE}${pre(l)}/edge</loc>\n    <lastmod>${EDGE_LAST_MOD}</lastmod>\n${alts}\n  </url>`;
  }).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`, { status: 200, headers: { "content-type": "application/xml; charset=utf-8" } });
}
