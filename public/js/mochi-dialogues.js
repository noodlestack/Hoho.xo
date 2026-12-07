/* ==========================================================================
   Hoho.xo — Mochi Global Meme & Slang Dialogues (75+ Languages, 300+ Lines)
   Auto-spoken periodically while Mochi roams and whenever tapped/petted.
   ========================================================================== */
(function () {
  "use strict";

  const MOCHI_GLOBAL_DIALOGUES = [
    // Southeast Asia — Filipino (Tagalog / Taglish)
    { lang: "PH", text: "Sana all may treats." },
    { lang: "PH", text: "Forda tulog ang ferson." },
    { lang: "PH", text: "Dasurv ko ng chimken!" },
    { lang: "PH", text: "Awit, walang ulam." },
    // Cebuano (Bisaya)
    { lang: "CEB", text: "Yawa, gutom na ko!" },
    { lang: "CEB", text: "Lami kaayo matulog, bai." },
    { lang: "CEB", text: "Ayaw kog labda, iring ra ko." },
    { lang: "CEB", text: "Nganong way isda? Charot!" },
    // Ilocano
    { lang: "ILO", text: "Apo, mabisinakon!" },
    { lang: "ILO", text: "Maturogak pay, awan pakialam mo." },
    { lang: "ILO", text: "Naimas ti ikan, kabsat!" },
    { lang: "ILO", text: "Naglaka met a mauma." },
    // Indonesian
    { lang: "ID", text: "Mager banget, Bang." },
    { lang: "ID", text: "Bercyanda~" },
    { lang: "ID", text: "Gak bahaya ta?" },
    { lang: "ID", text: "Info loker tidur 24 jam." },
    // Javanese
    { lang: "JV", text: "Piye kabare? Enak jamanku toh?" },
    { lang: "JV", text: "Waduh, luwe banget iki." },
    { lang: "JV", text: "Santai wae, Mas." },
    { lang: "JV", text: "Ojo ganggu, aku arep turu." },
    // Malay
    { lang: "MY", text: "Santai je la, bro." },
    { lang: "MY", text: "Koyak mental aku." },
    { lang: "MY", text: "Padu beb, ikan ni!" },
    { lang: "MY", text: "Alamak, kantoi!" },
    // Vietnamese
    { lang: "VN", text: "Ảo thật đấy!" },
    { lang: "VN", text: "Hết cứu." },
    { lang: "VN", text: "U là trời, đói quá!" },
    { lang: "VN", text: "Làm tí pate không?" },
    // Thai
    { lang: "TH", text: "ตัวแม่จะแคร์เพื่อ?" },
    { lang: "TH", text: "ช็อตฟีลมาก" },
    { lang: "TH", text: "ตึงจัด!" },
    { lang: "TH", text: "กินข้าวหรือยัง? ฉันยัง!" },
    // Burmese
    { lang: "MM", text: "ဗိုက်ဆာနေပြီ ဘရို!" },
    { lang: "MM", text: "အိပ်ချင်တယ်၊ မနှောင့်ယှက်နဲ့။" },
    { lang: "MM", text: "ငါးပေးပါ၊ မဟုတ်ရင် ကုတ်မယ်။" },
    { lang: "MM", text: "အေးဆေးပဲ!" },
    // Khmer
    { lang: "KH", text: "ឃ្លានណាស់ ប្រូ!" },
    { lang: "KH", text: "ខ្ជិលណាស់ ចង់ដេក។" },
    { lang: "KH", text: "សុំត្រីមួយមក!" },
    { lang: "KH", text: "កុំរំខានខ្ញុំ!" },
    // Lao
    { lang: "LA", text: "หิวข้าวหลายเด้อ!" },
    { lang: "LA", text: "ຂີ້ຄ້ານຫຼາຍ, ຢາກນອນ." },
    { lang: "LA", text: "ຂໍປາແດ່!" },
    { lang: "LA", text: "ສະບາຍດີ, ແຕ່ບໍ່ມີອາຫານ." },

    // East Asia — Japanese
    { lang: "JP", text: "草 (Kusa)" },
    { lang: "JP", text: "それな！" },
    { lang: "JP", text: "ちゅーるくれないと暴れるにゃ。" },
    { lang: "JP", text: "ぴえん 🥺" },
    // Korean
    { lang: "KR", text: "킹받네..." },
    { lang: "KR", text: "어쩔티비~" },
    { lang: "KR", text: "폼 미쳤다!" },
    { lang: "KR", text: "간식 내놔, 집사야." },
    // Mandarin Chinese
    { lang: "CN", text: "躺平了，别管我。" },
    { lang: "CN", text: "芭比Q了！" },
    { lang: "CN", text: "栓Q (Shuan Q)" },
    { lang: "CN", text: "YYDS (永远的神)!" },
    // Cantonese
    { lang: "HK", text: "CLS (黐線)!" },
    { lang: "HK", text: "世一貓咪！" },
    { lang: "HK", text: "佛系等開飯。" },
    { lang: "HK", text: "唔好搞我，我想訓覺。" },
    // Mongolian
    { lang: "MN", text: "Өлсөж үхлээ, хөөе!" },
    { lang: "MN", text: "Тайван бай, би муур." },
    { lang: "MN", text: "Унтах цаг боллоо." },
    { lang: "MN", text: "Загас өгөөч, андаа!" },

    // South Asia — Hindi / Hinglish
    { lang: "IN", text: "Moye moye..." },
    { lang: "IN", text: "System phaad denge!" },
    { lang: "IN", text: "Khatam, tata, bye-bye!" },
    { lang: "IN", text: "Bhai, khana kidhar hai?" },
    // Bengali
    { lang: "BD", text: "Ki obostha, mama?" },
    { lang: "BD", text: "Bhaai, ektu maach dao." },
    { lang: "BD", text: "Khela hobe!" },
    { lang: "BD", text: "Amar matha kharap hoye jacche." },
    // Urdu
    { lang: "PK", text: "Scene on hai, bhai!" },
    { lang: "PK", text: "Meri marzi, main billi hoon." },
    { lang: "PK", text: "Chai nahi, doodh lao!" },
    { lang: "PK", text: "Kya mazak hai yeh?" },
    // Punjabi
    { lang: "PA", text: "Ki haal aa, paaji? Khana kithe aa?" },
    { lang: "PA", text: "Chak de phatte!" },
    { lang: "PA", text: "Balle balle, machli mil gayi!" },
    { lang: "PA", text: "Mainu neend aa rahi aa." },
    // Tamil
    { lang: "TA", text: "Vibe-u mukkiyam, machi!" },
    { lang: "TA", text: "Enna kodumai Saravanan idhu?" },
    { lang: "TA", text: "Soru podu, illana ratham thaan." },
    { lang: "TA", text: "Vera level meen!" },
    // Telugu
    { lang: "TE", text: "Enti bro idhi? Food ekkada?" },
    { lang: "TE", text: "Thaggede le!" },
    { lang: "TE", text: "Nidra vastundi, disturb cheyaku." },
    { lang: "TE", text: "Aakali vestundi, guru!" },
    // Marathi
    { lang: "MR", text: "Kay challay, bhau?" },
    { lang: "MR", text: "Mala bhuk lagli aahe!" },
    { lang: "MR", text: "Vishay hard aahe!" },
    { lang: "MR", text: "Jhopya kadhaychya aahet." },
    // Gujarati
    { lang: "GU", text: "Kem cho? Khavanu kya che?" },
    { lang: "GU", text: "Maja ni life!" },
    { lang: "GU", text: "Bahu bhookh laagi che, mota bhai." },
    { lang: "GU", text: "Aaram karva de ne!" },
    // Malayalam
    { lang: "ML", text: "Scene contra aayi!" },
    { lang: "ML", text: "Poli sadhanam!" },
    { lang: "ML", text: "Enikku meen venam, aliya!" },
    { lang: "ML", text: "Oru mayathil okke!" },
    // Kannada
    { lang: "KN", text: "Yen guru, oota illa?" },
    { lang: "KN", text: "Full tight sleep!" },
    { lang: "KN", text: "Sakkath aagide!" },
    { lang: "KN", text: "Sumne iru, naanu bekku." },
    // Nepali
    { lang: "NP", text: "K cha, bro? Khana khai?" },
    { lang: "NP", text: "Babbal cha yo box!" },
    { lang: "NP", text: "Alchi lagyo, sutne ho." },
    { lang: "NP", text: "Machha deu na, yaar!" },
    // Sinhala
    { lang: "LK", text: "Ado, mata badagini!" },
    { lang: "LK", text: "Pissu hadenawa!" },
    { lang: "LK", text: "Malu tikak dennako." },
    { lang: "LK", text: "Nidimathai, wada denna epa." },

    // Middle East & Central Asia — Arabic
    { lang: "AR", text: "يا عمي، فين الأكل؟" },
    { lang: "AR", text: "وضع الطيران." },
    { lang: "AR", text: "مش فاضي، عندي غفوة." },
    { lang: "AR", text: "هبد في هبد!" },
    // Persian (Farsi)
    { lang: "FA", text: "داداش، غذا کو؟" },
    { lang: "FA", text: "حوصله ندارم، ولم کن." },
    { lang: "FA", text: "خیلی خفنه این جعبه!" },
    { lang: "FA", text: "پیشی گرسنه‌ست، جدی بگیر!" },
    // Turkish
    { lang: "TR", text: "Aynen kanka, mama ver." },
    { lang: "TR", text: "Bana ne, ben kediyim." },
    { lang: "TR", text: "Şaka maka acıktım." },
    { lang: "TR", text: "Pisi pisi deme, gelmiyorum." },
    // Hebrew
    { lang: "HE", text: "אחי, איפה האוכל?" },
    { lang: "HE", text: "סבבה, אבל תביא טונה." },
    { lang: "HE", text: "אין לי כוח לחיים האלה." },
    { lang: "HE", text: "יאללה, לישון." },
    // Kazakh
    { lang: "KZ", text: "Братан, тамақ қайда?" },
    { lang: "KZ", text: "Қарным ашты, ойбай!" },
    { lang: "KZ", text: "Тиіспе, мен ұйықтаймын." },
    { lang: "KZ", text: "Балық берші, дос!" },
    // Uzbek
    { lang: "UZ", text: "Aka, ovqat qani?" },
    { lang: "UZ", text: "Qornim ochdi, yordam!" },
    { lang: "UZ", text: "Charchadim, uxlayman." },
    { lang: "UZ", text: "Zo'r ekan bu quti!" },
    // Georgian
    { lang: "GE", text: "ძმა, საჭმელი სადაა?" },
    { lang: "GE", text: "მშია, რა ხდება?" },
    { lang: "GE", text: "დამანებე თავი, მძინავს." },
    { lang: "GE", text: "თევზი მომეცი!" },
    // Armenian
    { lang: "AM", text: "Ապեր, ուտելիքը ու՞ր ա:" },
    { lang: "AM", text: "Սոված եմ, արա!" },
    { lang: "AM", text: "Քնում եմ, մի խանգարի:" },
    { lang: "AM", text: "Ձուկ տուր, ախպեր:" },
    // Azerbaijani
    { lang: "AZ", text: "Qaqaş, yemək hanı?" },
    { lang: "AZ", text: "Acdım e, vallah!" },
    { lang: "AZ", text: "Mənə dəymə, yatıram." },
    { lang: "AZ", text: "Balıq ver, canım!" },

    // Western & Northern Europe — English (Global Internet)
    { lang: "EN", text: "No thoughts, just vibes." },
    { lang: "EN", text: "Let him cook." },
    { lang: "EN", text: "I can haz cheezburger?" },
    { lang: "EN", text: "Skill issue, human." },
    // French
    { lang: "FR", text: "Quoicoubeh!" },
    { lang: "FR", text: "C'est carré, mon reuf." },
    { lang: "FR", text: "J'ai la flemme absolue." },
    { lang: "FR", text: "Wesh, les croquettes ?" },
    // German
    { lang: "DE", text: "Digga, wo ist mein Futter?" },
    { lang: "DE", text: "Läuft bei mir." },
    { lang: "DE", text: "Bruder muss los." },
    { lang: "DE", text: "Gönn dir mal ein Nickerchen." },
    // Dutch
    { lang: "NL", text: "Gekoloniseerd! (Deze doos is van mij.)" },
    { lang: "NL", text: "Helaas pindakaas." },
    { lang: "NL", text: "Doe maar normaal, geef snoepjes." },
    { lang: "NL", text: "Lekker bezig, pik!" },
    // Swedish
    { lang: "SE", text: "Lagom trött idag." },
    { lang: "SE", text: "Fika? Nej, fisk!" },
    { lang: "SE", text: "Bror, vad håller du på med?" },
    { lang: "SE", text: "Sjukt najs låda." },
    // Norwegian
    { lang: "NO", text: "Helt texas i matskåla!" },
    { lang: "NO", text: "Koser meg glugg i hjel." },
    { lang: "NO", text: "Gi meg laks, kompis." },
    { lang: "NO", text: "Orker ikke, skal sove." },
    // Danish
    { lang: "DK", text: "Hygge? Kun med tun." },
    { lang: "DK", text: "Hvad sker der, makker?" },
    { lang: "DK", text: "Jeg gider ikke i dag." },
    { lang: "DK", text: "Giv mig mad, nu!" },
    // Finnish
    { lang: "FI", text: "Torille! (Kunhan saan kalaa.)" },
    { lang: "FI", text: "Ei jaksa." },
    { lang: "FI", text: "Kalsarikännit... mutta kissanmintulla." },
    { lang: "FI", text: "Ruokaa, kiitos." },
    // Icelandic
    { lang: "IS", text: "Þetta reddast... ef ég fæ fisk." },
    { lang: "IS", text: "Ég er svangur, vinur!" },
    { lang: "IS", text: "Ekki trufla, ég er að sofa." },
    { lang: "IS", text: "Geðveikur kassi!" },
    // Irish (Gaeilge)
    { lang: "IE", text: "Cad é an craic? Cá bhfuil an t-iasc?" },
    { lang: "IE", text: "Tá ocras an domhain orm!" },
    { lang: "IE", text: "Fág mé i mo shuaimhneas." },
    { lang: "IE", text: "Is cat maith mé, tabhair bia dom." },
    // Welsh
    { lang: "CY", text: "Bore da, ble mae'r pysgod?" },
    { lang: "CY", text: "Rydw i'n flinedig iawn." },
    { lang: "CY", text: "Paid â'm poeni, cath ydw i." },
    { lang: "CY", text: "Bwyd nawr, os gwelwch yn dda!" },

    // Southern Europe — Spanish
    { lang: "ES", text: "¿Y la de chambear te la sabes?" },
    { lang: "ES", text: "Tieso me quedé." },
    { lang: "ES", text: "Contexto, sin pretexto." },
    { lang: "ES", text: "Mishi tiene hambre." },
    // Portuguese
    { lang: "PT", text: "Tankei foi nada." },
    { lang: "PT", text: "Sextou, cadê o sachê?" },
    { lang: "PT", text: "Calma, calabreso!" },
    { lang: "PT", text: "Fixe, mas dá-me peixe." },
    // Italian
    { lang: "IT", text: "Fra, zero sbatti oggi." },
    { lang: "IT", text: "Tutto apposto a Ferragosto." },
    { lang: "IT", text: "Dammi il tonno o chiamo i carabinieri." },
    { lang: "IT", text: "Mamma mia, che sonno." },
    // Greek
    { lang: "GR", text: "Έλα ρε φίλε, πεινάω!" },
    { lang: "GR", text: "Χαλαρά, είμαι γάτα." },
    { lang: "GR", text: "Άσε με ήσυχο, κοιμάμαι." },
    { lang: "GR", text: "Φέρε ψάρι, μάγκα!" },
    // Catalan
    { lang: "CA", text: "Tinc molta gana, nano!" },
    { lang: "CA", text: "Quina mandra que faig." },
    { lang: "CA", text: "Dona'm peix, si us plau." },
    { lang: "CA", text: "Deixa'm dormir en pau." },
    // Basque
    { lang: "EU", text: "Gose naiz, lagun!" },
    { lang: "EU", text: "Eman arraina, mesedez!" },
    { lang: "EU", text: "Lo egin nahi dut." },
    { lang: "EU", text: "Lasai, katua naiz." },
    // Maltese
    { lang: "MT", text: "Mela, fejn hu l-ikel?" },
    { lang: "MT", text: "Għandi l-ġuħ, ħabib!" },
    { lang: "MT", text: "Ħallini norqod." },
    { lang: "MT", text: "Tajjeb ħafna dan il-ħut!" },

    // Eastern Europe — Russian
    { lang: "RU", text: "Наташ, вставай, мы там всё уронили." },
    { lang: "RU", text: "Это фиаско, братан." },
    { lang: "RU", text: "Кринж какой-то." },
    { lang: "RU", text: "Чисто на чилле, на расслабоне." },
    // Ukrainian
    { lang: "UA", text: "Кіт хоче їсти, алло!" },
    { lang: "UA", text: "Ну це вже база." },
    { lang: "UA", text: "Шо по рибі, друже?" },
    { lang: "UA", text: "Не чіпай мене, я сплю." },
    // Polish
    { lang: "PL", text: "Bóbr kurwa! ...A nie, to ja, kot." },
    { lang: "PL", text: "Baza." },
    { lang: "PL", text: "Daj szamkę, człowieku." },
    { lang: "PL", text: "Ale urwał!" },
    // Czech
    { lang: "CZ", text: "Kámo, kde je žrádlo?" },
    { lang: "CZ", text: "V pohodě, jsem kočka." },
    { lang: "CZ", text: "Nech mě spát, jo?" },
    { lang: "CZ", text: "To je úplnej bizár." },
    // Slovak
    { lang: "SK", text: "Kamoš, daj mi rybu!" },
    { lang: "SK", text: "Som hladný ako vlk... teda mačka." },
    { lang: "SK", text: "Nechaj ma na pokoji." },
    { lang: "SK", text: "Idem si zdriemnuť." },
    // Hungarian
    { lang: "HU", text: "Bojler eladó! ...Vagyis, halat kérek." },
    { lang: "HU", text: "Tesó, hol a kaja?" },
    { lang: "HU", text: "Hagyjál aludni!" },
    { lang: "HU", text: "Ez nagyon adja!" },
    // Romanian
    { lang: "RO", text: "Băi frate, unde-i mâncarea?" },
    { lang: "RO", text: "N-am chef de nimic azi." },
    { lang: "RO", text: "Dă-mi niște pește, boss!" },
    { lang: "RO", text: "Lasă-mă să dorm, te rog." },
    // Bulgarian
    { lang: "BG", text: "Брат, къде е храната?" },
    { lang: "BG", text: "Мързи ме да гледам." },
    { lang: "BG", text: "Дай риба, шефе!" },
    { lang: "BG", text: "Остави ме да спя." },
    // Serbian / Croatian
    { lang: "RS", text: "Brate, gde je hrana?" },
    { lang: "RS", text: "Laganini, samo spavanje." },
    { lang: "RS", text: "Nemoj me dirati, spavam." },
    { lang: "RS", text: "Daj ribu, legendo!" },
    // Lithuanian
    { lang: "LT", text: "Seni, kur mano maistas?" },
    { lang: "LT", text: "Tingiu judėti." },
    { lang: "LT", text: "Duok žuvies, žmogau!" },
    { lang: "LT", text: "Netrukdyk, aš miegu." },
    // Latvian
    { lang: "LV", text: "Čau, kur ir zivs?" },
    { lang: "LV", text: "Man slinkums, es guļu." },
    { lang: "LV", text: "Dod ēst, cilvēk!" },
    { lang: "LV", text: "Viss kārtībā, es esmu kaķis." },
    // Estonian
    { lang: "EE", text: "Kuule, kus mu toit on?" },
    { lang: "EE", text: "Ei viitsi täna." },
    { lang: "EE", text: "Anna kala, palun!" },
    { lang: "EE", text: "Lase mul magada." },
    // Albanian
    { lang: "AL", text: "O vëlla, ku është ushqimi?" },
    { lang: "AL", text: "Më lër rehat, po fle." },
    { lang: "AL", text: "Më jep peshk, shoku!" },
    { lang: "AL", text: "S'kam nerva sot." },

    // Africa — Swahili
    { lang: "SW", text: "Hakuna matata, lete samaki." },
    { lang: "SW", text: "Acha mchezo, nina njaa!" },
    { lang: "SW", text: "Sawa sawa, bosi." },
    { lang: "SW", text: "Paka mjanja hapa!" },
    // Nigerian Pidgin
    { lang: "NG", text: "No wahala, just bring food." },
    { lang: "NG", text: "E choke!" },
    { lang: "NG", text: "Omo, I tire for this life." },
    { lang: "NG", text: "Abeg, no disturb my sleep." },
    // Yoruba
    { lang: "YO", text: "Ebi n pa mi, omo!" },
    { lang: "YO", text: "Jọwọ, fun mi ni ẹja." },
    { lang: "YO", text: "Mo fẹ sun, ma yọ mi lẹnu." },
    { lang: "YO", text: "O ga o!" },
    // Igbo
    { lang: "IG", text: "Agụụ na-agụ m, nwanne!" },
    { lang: "IG", text: "Nye m azụ, biko." },
    { lang: "IG", text: "Hapụ m ka m rahụ ụra." },
    { lang: "IG", text: "Ọ dị mma, mana ebee ka nri dị?" },
    // Hausa
    { lang: "HA", text: "Ina jin yunwa, aboki!" },
    { lang: "HA", text: "Ka ba ni kifi!" },
    { lang: "HA", text: "Bari in yi barci." },
    { lang: "HA", text: "Babu matsala, ni kyanwa ce." },
    // Afrikaans
    { lang: "ZA", text: "Eish, waar's my kos?" },
    { lang: "ZA", text: "Lekker slaap, tjomma!" },
    { lang: "ZA", text: "Ja nee, dis 'n probleem." },
    { lang: "ZA", text: "Moenie worry nie, ek's 'n kat." },
    // Zulu
    { lang: "ZU", text: "Ngilambile, mfowethu!" },
    { lang: "ZU", text: "Nginike inhlanzi, bo!" },
    { lang: "ZU", text: "Ngicela ukulala." },
    { lang: "ZU", text: "Sharp sharp, ngiyikati." },
    // Xhosa
    { lang: "XH", text: "Ndilambile, mhlobo!" },
    { lang: "XH", text: "Ndinike intlanzi!" },
    { lang: "XH", text: "Ndiyozela, sukundihlupha." },
    { lang: "XH", text: "Kulungile, kodwa phi ukutya?" },
    // Amharic
    { lang: "ET", text: "ርቦኛል ወንድሜ!" },
    { lang: "ET", text: "ዓሳ ስጠኝ!" },
    { lang: "ET", text: "እንቅልፍ መጣብኝ፣ ተወኝ።" },
    { lang: "ET", text: "ችግር የለም፣ ድመት ነኝ።" },
    // Somali
    { lang: "SO", text: "Waan gaajoonayaa, saaxiib!" },
    { lang: "SO", text: "Kalluun i sii!" },
    { lang: "SO", text: "Ha i dhibin, waan seexanayaa." },
    { lang: "SO", text: "Waa caadi, bisad baan ahay." },
    // Malagasy
    { lang: "MG", text: "Noana aho, ry namana!" },
    { lang: "MG", text: "Omeo trondro aho!" },
    { lang: "MG", text: "Te hatory aho, aza manelingelina." },
    { lang: "MG", text: "Tsy maninona, saka aho." },

    // The Americas & Oceania — Quechua
    { lang: "QU", text: "Yarqasqam kachkani!" },
    { lang: "QU", text: "Challwata quway!" },
    { lang: "QU", text: "Puñuyta munani." },
    { lang: "QU", text: "Allillanmi, michim kani." },
    // Guarani
    { lang: "GN", text: "Cheñembyahýi, che irũ!" },
    { lang: "GN", text: "Eme'ẽ chéve pira!" },
    { lang: "GN", text: "Akeséma, ani chemyangekói." },
    { lang: "GN", text: "Iporãnte, mbarakaja che." },
    // Haitian Creole
    { lang: "HT", text: "Mwen grangou, zanmi!" },
    { lang: "HT", text: "Ban mwen pwason!" },
    { lang: "HT", text: "Pa deranje m, m ap dòmi." },
    { lang: "HT", text: "Pa gen pwoblèm, m se yon chat." },
    // Jamaican Patois
    { lang: "JM", text: "Wah gwaan? Weh di fish deh?" },
    { lang: "JM", text: "Mi hungry bad, bredrin!" },
    { lang: "JM", text: "Nuh bother mi, mi a sleep." },
    { lang: "JM", text: "Irie vibes only." },
    // Maori
    { lang: "MI", text: "Kei te hiakai ahau, e hoa!" },
    { lang: "MI", text: "Homai he ika!" },
    { lang: "MI", text: "Kei te hiamoe ahau." },
    { lang: "MI", text: "Ka pai tēnei pouaka!" },
    // Hawaiian
    { lang: "HAW", text: "Pōloli au, e hoa!" },
    { lang: "HAW", text: "Hāʻawi mai i ka iʻa!" },
    { lang: "HAW", text: "Makemake au e hiamoe." },
    { lang: "HAW", text: "Aʻole pilikia, he pōpoki au." },
    // Samoan
    { lang: "SM", text: "Ua ou fia ʻai, uso!" },
    { lang: "SM", text: "Aumai se iʻa!" },
    { lang: "SM", text: "Ua ou fia moe." },
    { lang: "SM", text: "E leai se faʻafitauli." },
    // Tok Pisin
    { lang: "PG", text: "Mi hangre tru, wantok!" },
    { lang: "PG", text: "Givim mi pis!" },
    { lang: "PG", text: "Mi laik slip, no ken hambak." },
    { lang: "PG", text: "Olgeta samting i orait." },
  ];

  // Fisher-Yates shuffle bag so Mochi never repeats lines until cycling through
  let bag = [];
  function nextMochiGlobalDialogue() {
    if (!bag.length) {
      bag = MOCHI_GLOBAL_DIALOGUES.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
    }
    const item = bag.pop();
    return `[${item.lang}] ${item.text}`;
  }

  window.HohoMochiDialogues = {
    all: MOCHI_GLOBAL_DIALOGUES,
    next: nextMochiGlobalDialogue,
  };
})();
