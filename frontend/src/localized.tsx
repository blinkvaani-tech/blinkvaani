import { label } from "./ui-language";

// Only fixed interface strings pass through this dictionary. User content is rendered directly.
const copy: Record<string, [string, string]> = {
  "Local speech voice": ["डिवाइस पर उपलब्ध आवाज़", "उपकरणावर उपलब्ध आवाज"],
  "Automatic voice": ["स्वचालित चयन", "आपोआप निवडा"],
  "No matching voice detected": [
    "इस भाषा की आवाज़ उपलब्ध नहीं है",
    "या भाषेचा आवाज उपलब्ध नाही",
  ],
  "Speech rate": ["बोलने की गति", "बोलण्याचा वेग"],
  "Speech volume": ["आवाज़ का स्तर", "आवाजाची पातळी"],
  "Camera resolution": ["कैमरे का रिज़ॉल्यूशन", "कॅमेऱ्याचे रिझोल्यूशन"],
  "Scan keyboard by row, then key": [
    "कीबोर्ड में पहले पंक्ति चुनें, फिर कुंजी",
    "कळफलकावर आधी ओळ निवडा, नंतर कळ",
  ],
  "Message draft": ["संदेश का मसौदा", "संदेशाचा मसुदा"],
  "Suggested words": ["सुझाए गए शब्द", "सुचवलेले शब्द"],
  "Sentence completions": ["वाक्य पूरा करने के सुझाव", "वाक्य पूर्ण करण्यासाठी सूचना"],
  "Start a phrase to find matching completions.": [
    "मिलते-जुलते सुझाव देखने के लिए कुछ शब्द लिखें।",
    "जुळणाऱ्या सूचना पाहण्यासाठी काही शब्द लिहा.",
  ],
  "Basic needs": ["बुनियादी ज़रूरतें", "मूलभूत गरजा"],
  Healthcare: ["स्वास्थ्य संबंधी संदेश", "आरोग्यविषयक संदेश"],
  "Daily communication": ["रोज़मर्रा के संदेश", "दैनंदिन संदेश"],
  Family: ["परिवार", "कुटुंब"],
  Favorites: ["पसंदीदा", "आवडते"],
  "Personal phrases": ["निजी वाक्य", "वैयक्तिक वाक्ये"],
  "Personal phrase": ["निजी वाक्य", "वैयक्तिक वाक्य"],
  Edit: ["संपादित करें", "संपादित करा"],
  Favorite: ["पसंदीदा", "आवडते"],
  "Move up": ["ऊपर ले जाएँ", "वर हलवा"],
  "Move down": ["नीचे ले जाएँ", "खाली हलवा"],
  "Add phrase": ["वाक्य जोड़ें", "वाक्य जोडा"],
  "Save phrase": ["वाक्य सहेजें", "वाक्य जतन करा"],
  "Enter a unique phrase.": ["एक अलग वाक्य दर्ज करें।", "वेगळे वाक्य लिहा."],
  "You can save up to 25 personal phrases.": [
    "आप अधिकतम २५ निजी वाक्य सहेज सकते हैं।",
    "तुम्ही जास्तीत जास्त २५ वैयक्तिक वाक्ये जतन करू शकता.",
  ],
  "Giving a voice through eyes": ["आँखों के ज़रिए संवाद", "डोळ्यांतून संवाद"],
  "Decoding of Morse Code from Eye Blinks Using Machine Learning. Savitribai Phule Pune University, Computer Engineering, 2026–2027.":
    [
      "मशीन लर्निंग से आँखों की झपक में दिए गए मोर्स संकेत पढ़ना। सावित्रीबाई फुले पुणे विश्वविद्यालय, कंप्यूटर इंजीनियरिंग, २०२६–२०२७।",
      "यंत्र शिक्षण वापरून पापण्यांच्या हालचालींमधील मोर्स संकेत वाचणे. सावित्रीबाई फुले पुणे विद्यापीठ, संगणक अभियांत्रिकी, २०२६–२०२७.",
    ],
  "Project team": ["परियोजना दल", "प्रकल्प संघ"],
  "Bengare Bhagyashree · Chavan Bhumika · Jadhav Trupti. Project guide: Prof. Dhumal S.N.":
    [
      "बेंगरे भाग्यश्री, चव्हाण भूमिका और जाधव तृप्ति। मार्गदर्शक: प्रा. धुमाळ एस. एन.",
      "बेंगरे भाग्यश्री, चव्हाण भूमिका आणि जाधव तृप्ती. मार्गदर्शक: प्रा. धुमाळ एस. एन.",
    ],
  "Project objective": ["परियोजना का उद्देश्य", "प्रकल्पाचा उद्देश"],
  "Measure eye closure locally, distinguish deliberate blinks, and turn a confirmed message into speech.":
    [
      "अपने कंप्यूटर पर आँख बंद रहने का समय मापें, जानबूझकर झपकने की पहचान करें और चुने हुए संदेश को सुनें।",
      "आपल्या संगणकावर डोळे मिटण्याचा कालावधी मोजा, जाणीवपूर्वक मिटलेल्या पापण्या ओळखा आणि निवडलेला संदेश ऐका.",
    ],
  "Compose and speak": ["संदेश लिखें और सुनें", "संदेश लिहा आणि ऐका"],
  "Enter Morse using eye blinks or the dot and dash controls. Hear the result using a local Windows voice.":
    [
      "आँख झपकाकर या बिंदु और डैश के बटन से मोर्स संकेत दर्ज करें। संदेश को Windows पर उपलब्ध आवाज़ में सुनें।",
      "पापण्या मिटून किंवा टिंब आणि रेघ या बटणांनी मोर्स संकेत द्या. Windows मध्ये उपलब्ध असलेल्या आवाजात संदेश ऐका.",
    ],
  "Personal calibration": ["व्यक्तिगत अंशांकन", "वैयक्तिक अंशांकन"],
  "Adjust closure duration and pauses for your own pace.": [
    "अपनी सुविधा के अनुसार आँख बंद रखने का समय और विराम तय करें।",
    "आपल्या सोयीनुसार डोळे मिटण्याचा कालावधी आणि विराम ठरवा.",
  ],
  "Connected care": ["देखभालकर्ता से संपर्क", "काळजीवाहकाशी संपर्क"],
  "Choose which messages to share with an authorized caregiver and see when assistance is acknowledged.":
    [
      "अधिकृत देखभालकर्ता को भेजने के लिए संदेश चुनें। मदद की विनती स्वीकार होने पर उसकी स्थिति देखें।",
      "अधिकृत काळजीवाहकाला पाठवण्यासाठी संदेश निवडा. मदतीच्या विनंतीची पोच मिळाल्यावर तिची स्थिती पाहा.",
    ],
  "1. Calibrate": ["१. अंशांकन करें", "१. अंशांकन करा"],
  "Look at the camera and provide open-eye, natural, short and long examples.":
    [
      "कैमरे की ओर देखें। आँखें खुली रखें, फिर सामान्य ढंग से, थोड़ी देर और अधिक देर के लिए झपकें।",
      "कॅमेऱ्याकडे पाहा. डोळे उघडे ठेवा. नंतर नैसर्गिकरीत्या, थोडा वेळ आणि जास्त वेळ पापण्या मिटा.",
    ],
  "2. Compose": ["२. संदेश लिखें", "२. संदेश लिहा"],
  "A short intentional closure adds a dot. A longer one adds a dash. Pause to finish a letter.":
    [
      "थोड़ी देर आँख बंद करने से बिंदु बनता है और अधिक देर बंद करने से डैश। एक अक्षर पूरा करने के लिए रुकें।",
      "थोडा वेळ पापण्या मिटल्यास टिंब आणि जास्त वेळ मिटल्यास रेघ उमटते. अक्षर पूर्ण करण्यासाठी थांबा.",
    ],
  "3. Act": ["३. क्रिया चुनें", "३. कृती निवडा"],
  "A sustained closure switches to scanning. Blink to select Speak, Delete, or another highlighted action.":
    [
      "आँखें देर तक बंद रखने से विकल्प बारी-बारी से उभरते हैं। बोलें, मिटाएँ या कोई और विकल्प उभरने पर आँख झपकाकर उसे चुनें।",
      "पापण्या दीर्घकाळ मिटल्यावर पर्याय एकामागून एक ठळक होतात. बोलून दाखवा, पुसा किंवा हवा असलेला पर्याय ठळक झाल्यावर पापण्या मिटून तो निवडा.",
    ],
  "Camera unavailable": ["कैमरा उपलब्ध नहीं है", "कॅमेरा उपलब्ध नाही"],
  "Use the camera laptop, allow Windows desktop apps to access the camera, and close other camera apps. Try another device index in Settings.":
    [
      "कैमरा लगे लैपटॉप पर Windows डेस्कटॉप ऐप को कैमरे की अनुमति दें। कैमरा इस्तेमाल करने वाले अन्य ऐप बंद करें। सेटिंग्स में दूसरा कैमरा क्रमांक आज़माएँ।",
      "कॅमेरा जोडलेल्या लॅपटॉपवर Windows डेस्कटॉप अ‍ॅपना कॅमेरा वापरण्याची परवानगी द्या. कॅमेरा वापरणारी इतर अ‍ॅप बंद करा. सेटिंग्जमध्ये दुसरा कॅमेरा क्रमांक निवडून पाहा.",
    ],
  "Unexpected letters": ["अनचाहे अक्षर", "अनपेक्षित अक्षरे"],
  "Recalibrate in even light. Increase the minimum dot duration if relaxed blinks become symbols.":
    [
      "एकसमान रोशनी में फिर से अंशांकन करें। अगर सामान्य झपक से संकेत बनते हैं तो बिंदु का न्यूनतम समय बढ़ाएँ।",
      "समान प्रकाशात अंशांकन पुन्हा करा. नैसर्गिक हालचालींमुळे संकेत उमटत असल्यास टिंबाचा किमान कालावधी वाढवा.",
    ],
  "No speech": ["आवाज़ नहीं आ रही है", "आवाज येत नाही"],
  "Install a Windows voice for the selected language, restart your browser and try a quick message.":
    [
      "चुनी हुई भाषा की Windows आवाज़ स्थापित करें। ब्राउज़र फिर खोलें और एक त्वरित संदेश सुनें।",
      "निवडलेल्या भाषेचा आवाज Windows मध्ये स्थापित करा. ब्राउझर पुन्हा उघडून एखादा झटपट संदेश ऐका.",
    ],
  "Assistance delivery": ["मदद की विनती भेजना", "मदतीची विनंती पोहोचवणे"],
  "The caregiver needs access to this same server and an accepted connection. Acknowledgment appears when the caregiver responds. Use your established emergency contact method for urgent help.":
    [
      "देखभालकर्ता को इसी सर्वर तक पहुँच और स्वीकृत कनेक्शन चाहिए। उनके जवाब देने पर पुष्टि दिखती है। आपात स्थिति में अपना तय आपातकालीन संपर्क तरीका अपनाएँ।",
      "काळजीवाहकाला याच सर्व्हरवर प्रवेश आणि स्वीकारलेली जोडणी लागते. त्यांनी प्रतिसाद दिल्यावर पोच दिसते. आपत्कालीन मदतीसाठी तुमची ठरलेली संपर्कपद्धत वापरा.",
    ],
  "Camera and measurements": ["कैमरा और माप", "कॅमेरा आणि मोजमाप"],
  "Live frames are processed on the camera laptop and discarded. The research collector exports numeric measurements only when a participant code and consent have been supplied.":
    [
      "कैमरे की छवियाँ उसी लैपटॉप पर संसाधित होती हैं और फिर हटा दी जाती हैं। अध्ययन में प्रतिभागी का कोड और सहमति देने पर संख्यात्मक माप निर्यात किए जा सकते हैं।",
      "कॅमेऱ्याच्या प्रतिमांवर त्याच लॅपटॉपवर प्रक्रिया होते आणि नंतर त्या काढून टाकल्या जातात. अभ्यासात सहभागीचा कोड आणि संमती दिल्यावर संख्यात्मक मोजमाप निर्यात करता येतात.",
    ],
  "History and sharing": ["इतिहास और साझाकरण", "इतिहास आणि संदेश पाठवणे"],
  "Compose privately. Saving adds a local history record. Sharing or requesting help sends a separate copy to the caregiver you selected. Removing a connection removes its shared records.":
    [
      "आप निजी रूप से संदेश लिख सकते हैं। सहेजने पर वह स्थानीय इतिहास में जुड़ता है। साझा करने या मदद माँगने पर चुने हुए देखभालकर्ता को अलग प्रति जाती है। कनेक्शन हटाने से उससे जुड़े साझा रिकॉर्ड हट जाते हैं।",
      "तुम्ही संदेश खासगीत लिहू शकता. जतन केल्यावर तो स्थानिक इतिहासात दिसतो. संदेश पाठवताना किंवा मदत मागताना निवडलेल्या काळजीवाहकाला स्वतंत्र प्रत मिळते. जोडणी काढल्यावर तिच्याशी संबंधित सामायिक नोंदी हटतात.",
    ],
  "Local storage": ["स्थानीय संग्रह", "स्थानिक साठवण"],
  "Guest preferences stay in this browser. Account preferences and explicitly saved messages are stored in the application database.":
    [
      "अतिथि की पसंद इसी ब्राउज़र में रहती है। खाते की पसंद और आपके सहेजे हुए संदेश ऐप के डेटाबेस में रहते हैं।",
      "पाहुण्याची पसंती याच ब्राउझरमध्ये राहते. खात्याची पसंती आणि तुम्ही जतन केलेले संदेश अ‍ॅपच्या डेटाबेसमध्ये राहतात.",
    ],
  "Turn intentional eye blinks into text and speech using the camera on your laptop.":
    [
      "अपने लैपटॉप के कैमरे की मदद से आँख झपकाकर संदेश लिखें और सुनें।",
      "लॅपटॉपच्या कॅमेऱ्याच्या मदतीने पापण्या मिटून संदेश लिहा आणि ऐका.",
    ],
  "Personalize your blink timing.": [
    "अपने अनुसार झपकने का समय तय करें।",
    "तुमच्या सोयीनुसार पापण्या मिटण्याचा वेळ ठरवा.",
  ],
  "Find the symbols for each letter.": [
    "हर अक्षर के मोर्स संकेत देखें।",
    "प्रत्येक अक्षराचे मोर्स संकेत पाहा.",
  ],
  "Try a short guided phrase.": [
    "मार्गदर्शन के साथ एक छोटा वाक्य लिखें।",
    "मार्गदर्शनासह छोटे वाक्य लिहून पाहा.",
  ],
  "Guest workspace": ["अतिथि कार्यक्षेत्र", "पाहुण्याचे कार्यक्षेत्र"],
  "Sign out": ["साइन आउट करें", "साइन आउट करा"],
  Name: ["नाम", "नाव"],
  "Account type": ["खाते का प्रकार", "खात्याचा प्रकार"],
  User: ["उपयोगकर्ता", "वापरकर्ता"],
  Caregiver: ["देखभालकर्ता", "काळजीवाहक"],
  Email: ["ईमेल", "ईमेल"],
  Password: ["पासवर्ड", "पासवर्ड"],
  "A caregiver is helping me set up this account": [
    "देखभालकर्ता यह खाता बनाने में मेरी मदद कर रहे हैं",
    "हे खाते तयार करण्यासाठी काळजीवाहक मला मदत करत आहेत",
  ],
  "Remember me on this device for 30 days": [
    "इस डिवाइस पर मुझे ३० दिन तक साइन इन रखें",
    "या उपकरणावर मला ३० दिवस साइन इन ठेवा",
  ],
  "Use administrator authenticator": [
    "प्रशासक का प्रमाणीकरण ऐप इस्तेमाल करें",
    "प्रशासकाचे प्रमाणीकरण अ‍ॅप वापरा",
  ],
  "Authenticator code": ["प्रमाणीकरण ऐप का कोड", "प्रमाणीकरण अ‍ॅपचा कोड"],
  "Email code": ["ईमेल का कोड", "ईमेलमधील कोड"],
  "Resend code": ["कोड फिर भेजें", "कोड पुन्हा पाठवा"],
  "Continue as guest": ["अतिथि के रूप में आगे बढ़ें", "पाहुणे म्हणून पुढे जा"],
  "Display name": ["दिखाया जाने वाला नाम", "दिसणारे नाव"],
  "Save display name": ["नाम सहेजें", "नाव जतन करा"],
  "Interface language": ["इंटरफ़ेस की भाषा", "पडद्यावरील भाषा"],
  "Speech and quick phrase language": [
    "आवाज़ और त्वरित संदेशों की भाषा",
    "आवाज आणि झटपट संदेशांची भाषा",
  ],
  "Camera index": ["कैमरा क्रमांक", "कॅमेरा क्रमांक"],
  "Scanning interval (seconds)": [
    "विकल्प बदलने का अंतराल (सेकंड)",
    "पर्याय बदलण्याचे अंतर (सेकंद)",
  ],
  "High contrast": ["अधिक कंट्रास्ट", "अधिक रंगविरोध"],
  "Large text": ["बड़ा पाठ", "मोठी अक्षरे"],
  "Use trained classifier when installed": [
    "उपलब्ध होने पर प्रशिक्षित वर्गीकारक इस्तेमाल करें",
    "उपलब्ध असल्यास प्रशिक्षित वर्गीकारक वापरा",
  ],
  "Dark mode": ["गहरा रंग", "गडद रंग"],
  "Reduce motion": ["गतिशील प्रभाव घटाएँ", "हालचालींचे परिणाम कमी करा"],
  "Sign out all devices": [
    "सभी डिवाइस से साइन आउट करें",
    "सर्व उपकरणांवरून साइन आउट करा",
  ],
  "Delete my account…": ["मेरा खाता हटाएँ…", "माझे खाते हटवा…"],
  "Confirm permanent deletion by typing your email": [
    "स्थायी रूप से हटाने की पुष्टि के लिए अपना ईमेल लिखें",
    "कायमचे हटवण्याची पुष्टी करण्यासाठी तुमचा ईमेल लिहा",
  ],
  "Permanently delete my data": [
    "मेरा डेटा स्थायी रूप से हटाएँ",
    "माझा डेटा कायमचा हटवा",
  ],
  "Message to the project team": ["परियोजना दल के लिए संदेश", "प्रकल्प संघासाठी संदेश"],
  "Send feedback": ["प्रतिक्रिया भेजें", "अभिप्राय पाठवा"],
  "Feedback received by the project administrator.": [
    "प्रशासक को आपकी प्रतिक्रिया मिल गई है।",
    "प्रशासकाला तुमचा अभिप्राय मिळाला आहे.",
  ],
  "Academic assistive prototype · For emergencies, use your established emergency contact.":
    [
      "यह एक शैक्षणिक सहायक प्रोटोटाइप है। आपात स्थिति में अपने तय आपातकालीन संपर्क से मदद लें।",
      "हा एक शैक्षणिक सहाय्यक प्रोटोटाइप आहे. आपत्कालीन परिस्थितीत तुमच्या ठरलेल्या आपत्कालीन संपर्काची मदत घ्या.",
    ],
  "Invalid credentials.": ["ईमेल या पासवर्ड गलत है।", "ईमेल किंवा पासवर्ड चुकीचा आहे."],
  "Verify your email first.": [
    "पहले अपने ईमेल का सत्यापन करें।",
    "प्रथम तुमचा ईमेल पडताळा.",
  ],
  "Invalid or expired code.": [
    "कोड गलत है या उसकी अवधि समाप्त हो गई है।",
    "कोड चुकीचा आहे किंवा त्याची मुदत संपली आहे.",
  ],
  "Enter a valid email.": ["मान्य ईमेल दर्ज करें।", "वैध ईमेल लिहा."],
  "Use at least 10 characters for the password.": [
    "पासवर्ड में कम से कम १० अक्षर रखें।",
    "पासवर्डमध्ये किमान १० वर्ण वापरा.",
  ],
  "Enter a fresh authenticator code.": [
    "प्रमाणीकरण ऐप का नया कोड दर्ज करें।",
    "प्रमाणीकरण अ‍ॅपमधील नवीन कोड लिहा.",
  ],
  "If the account is eligible, a code has been sent.": [
    "यदि खाता पात्र है तो कोड भेज दिया गया है।",
    "खाते पात्र असल्यास कोड पाठवला आहे.",
  ],
  "Account updated. You can sign in.": [
    "खाता अपडेट हो गया है। अब साइन इन करें।",
    "खाते अद्ययावत झाले. आता साइन इन करा.",
  ],
  "Check your email for the verification code. Existing accounts can sign in or request a new code.":
    [
      "सत्यापन कोड के लिए ईमेल जाँचें। मौजूदा खाते से साइन इन करें या नया कोड माँगें।",
      "पडताळणीच्या कोडसाठी ईमेल तपासा. आधीचे खाते असल्यास साइन इन करा किंवा नवीन कोड मागवा.",
    ],
  "Please wait before trying again.": [
    "फिर प्रयास करने से पहले कुछ देर रुकें।",
    "पुन्हा प्रयत्न करण्यापूर्वी थोडे थांबा.",
  ],
  "Opening workspace…": ["कार्यक्षेत्र खुल रहा है…", "कार्यक्षेत्र उघडत आहे…"],
  Dismiss: ["बंद करें", "बंद करा"],
  "Page unavailable": ["पृष्ठ उपलब्ध नहीं है", "पान उपलब्ध नाही"],
  "Open your workspace": ["अपना कार्यक्षेत्र खोलें", "तुमचे कार्यक्षेत्र उघडा"],
  "Private history retention": [
    "निजी इतिहास रखने की अवधि",
    "खासगी इतिहास जतन करण्याचा कालावधी",
  ],
  "Keep until I delete": ["मेरे हटाने तक रखें", "मी हटवेपर्यंत जतन करा"],
  days: ["दिन", "दिवस"],
  "Continue with Google": [
    "Google के साथ जारी रखें",
    "Google सह पुढे जा",
  ],
  "Sign in with linked Google account": [
    "जुड़े Google खाते से साइन इन करें",
    "जोडलेल्या Google खात्याने साइन इन करा",
  ],
  "Link my Google account": ["मेरा Google खाता जोड़ें", "माझे Google खाते जोडा"],
  "Remove Google sign-in": ["Google साइन-इन हटाएँ", "Google साइन-इन काढा"],
  "Google sign-in removed.": [
    "Google साइन-इन हटा दिया गया।",
    "Google साइन-इन काढले.",
  ],
};

export function localCopy(text: string, language: string) {
  const index = language === "hi-IN" ? 0 : language === "mr-IN" ? 1 : undefined;
  return index === undefined
    ? text
    : (copy[text]?.[index] ?? label(text, language));
}
