// Terms of Use text in three languages, rendered by legal.js on #shartlar.
// Same block format as privacy-text.js: a string is a paragraph, { h3 } a sub-heading, { list: [] } a bulleted list,
// { rows: [[a, b]] } a two-column table. Inline: **bold**, [text](url), {email}.
// Bump VERSION and UPDATED whenever the meaning changes: sign-up stores the version a person agreed to.

export const VERSION = '1.0';
export const UPDATED = '2026-11-29';

const GOOGLE_TOS = 'https://policies.google.com/terms';
const GITHUB_TOS = 'https://docs.github.com/site-policy/github-terms/github-terms-of-service';
const SLOVO = 'https://github.com/hukenovs/slovo';

export const TERMS = {
  uz: {
    title: 'Foydalanish shartlari',
    lead: "Phoenix kar va eshitadigan odamlarni bir-biri bilan gaplashtirish uchun qilingan. Bu shartlar xizmatdan qanday foydalanish mumkinligini, bizning va sizning majburiyatlaringizni oddiy tilda yozadi. Iltimos, akkaunt ochishdan oldin o'qib chiqing.",
    updated: 'Kuchga kirgan sana',
    version: 'Versiya',
    toc: 'Mundarija',
    back: "Ro'yxatdan o'tishga qaytish",
    glanceT: 'Qisqasi',
    glance: [
      ["Phoenix yordamchi, rasmiy tarjimon emas.", "Shifokor, sud yoki favqulodda holatda malakali tarjimon chaqiring."],
      ["Bir-biringizni hurmat qiling.", "Suhbatda haqorat, tahdid va behayo ko'rinishlar taqiqlangan."],
      ["Yozganingiz o'zingizniki.", "Biz uni faqat xizmatni ishlatish uchun qayta ishlaymiz."],
      ["Akkauntni istalgan payt yopasiz.", "Hech qanday jarima yoki majburiyat qolmaydi."]
    ],
    sections: [
      { id: 'kelishuv', h: 'Shartlar haqida', body: [
        "Ushbu Foydalanish shartlari («Shartlar») siz bilan Phoenix («biz», «xizmat») o'rtasidagi kelishuv. Ular Phoenix veb-sayti, Android ilovasi va ular bilan ishlaydigan serverlarga taalluqli.",
        "Akkaunt ochganingizda, Google yoki GitHub bilan kirganingizda yoki xizmatdan boshqacha foydalanganingizda shu Shartlarni va [Maxfiylik siyosati](#maxfiylik)ni qabul qilgan bo'lasiz. Rozi bo'lmasangiz, iltimos, xizmatdan foydalanmang.",
        "Akkaunt ochish uchun kamida 13 yoshda bo'lishingiz kerak. 18 yoshga to'lmagan bo'lsangiz, ota-onangiz yoki vasiyingiz shu Shartlarni siz bilan birga o'qib chiqqan va rozi bo'lgan bo'lishi kerak."
      ] },
      { id: 'xizmat', h: 'Xizmat nima qiladi', body: [
        "Phoenix sun'iy intellekt yordamida kameradagi imo-ishorani matnga, mikrofondagi nutqni subtitrga aylantiradi, ikki kishini suhbat va video qo'ng'iroqqa ulaydi, imo-ishora lug'ati va mashqlarni ko'rsatadi.",
        "Hozir rus (RSL) va amerika (ASL) imo-ishora tillari taniladi. Boshqa tillar «Tez orada» deb belgilangan: ular uchun suhbat va yozish ishlaydi, lekin imo-ishora hali tanilmaydi.",
        "Tanish natijasi ehtimollikka asoslangan. Model ba'zan so'zni noto'g'ri tanishi, o'tkazib yuborishi yoki gapni noto'g'ri tuzishi mumkin. Aniqlik yorug'lik, kamera, tezlik va imo-ishora uslubiga bog'liq. Muhim gapni har doim suhbatdoshingiz bilan aniqlashtiring."
      ] },
      { id: 'tarjimon', h: "Rasmiy tarjimon o'rnini bosmaydi", body: [
        "Phoenix kundalik muloqotni osonlashtirish uchun. U **malakali imo-ishora tarjimonining o'rnini bosmaydi** va quyidagi holatlarda yagona vosita sifatida ishlatilmasligi kerak:",
        { list: [
          "tibbiy ko'rik, tashxis, dori yoki operatsiya haqidagi gaplar;",
          "sud, politsiya, notarius, shartnoma va boshqa huquqiy masalalar;",
          "imtihon, ishga qabul va rasmiy hujjatlar;",
          "hayot yoki sog'liqqa xavf bo'lgan har qanday favqulodda holat."
        ] },
        "Favqulodda holatda darhol **112** raqamiga murojaat qiling (yoki yashash joyingizdagi favqulodda xizmatga)."
      ] },
      { id: 'akkaunt', h: 'Akkauntingiz', body: [
        { list: [
          "Ro'yxatdan o'tishda o'zingiz haqingizda to'g'ri ma'lumot bering. Suhbatda suhbatdoshingiz akkauntingizdagi ismni ko'radi.",
          "Bitta akkaunt bitta odamga tegishli. Uni boshqalarga bermang va sotmang.",
          "Parolingizni va Google/GitHub akkauntingizni himoya qiling. Akkauntingiz orqali qilingan harakatlar uchun o'zingiz javobgarsiz.",
          "Akkauntingizdan begona odam foydalanganini sezsangiz, darhol {email} manziliga yozing."
        ] }
      ] },
      { id: 'qoidalar', h: 'Suhbat qoidalari', body: [
        "Suhbat va video qo'ng'iroqda real odam bilan gaplashasiz. Quyidagilar qat'iyan taqiqlanadi:",
        { list: [
          "haqorat, tahdid, ta'qib, kamsitish va nafratni qo'zg'atish, jumladan nogironlik, millat, din yoki jins asosida;",
          "kamerada yalang'ochlik, behayo yoki zo'ravonlik ko'rinishlari;",
          "voyaga yetmaganlarga oid har qanday nomaqbul kontent (bunday holatlar haqida vakolatli organlarga xabar beramiz);",
          "suhbatdoshning roziligisiz uni yozib olish, skrinshot qilib tarqatish yoki shaxsiy ma'lumotlarini oshkor qilish;",
          "boshqa odam yoki tashkilot nomidan o'zini tanishtirish, firibgarlik, spam va reklama;",
          "qonunga xilof faoliyatga undash."
        ] },
        "Suhbatdosh qoidani buzsa, suhbatni darhol tugating va {email} manziliga xona vaqti va nima bo'lganini yozing. Qoidani buzgan akkauntni ogohlantirishsiz to'xtatishimiz yoki butunlay yopishimiz mumkin."
      ] },
      { id: 'taqiq', h: 'Xizmatdan noto\'g\'ri foydalanish', body: [
        "Phoenix'ni hamma uchun ishlab turishi uchun quyidagilarni qilmang:",
        { list: [
          "serverga sun'iy ravishda ko'p so'rov yuborish, uni haddan tashqari yuklash yoki ishdan chiqarishga urinish;",
          "bepul reja limitlarini, kirish talabini yoki boshqa himoyalarni chetlab o'tish;",
          "xizmatga avtomatik dasturlar (bot, skreyper) bilan ruxsatsiz kirish yoki modellarimizni nusxalashga urinish;",
          "zararli kod yuborish yoki boshqa foydalanuvchilarning ulanishiga xalal berish."
        ] },
        "Xizmatni yaxshilash uchun xavfsizlik zaifligini topsangiz, uni ommaga e'lon qilishdan oldin {email} manziliga yozing. Halol xabar bergan odamga qarshi hech qanday choraga murojaat qilmaymiz."
      ] },
      { id: 'kontent', h: 'Sizning kontentingiz', body: [
        "Siz yozgan matn, imo-ishora va ovozingiz sizniki bo'lib qoladi. Xizmatni ishlatish uchun, ya'ni tanish, matnga aylantirish va suhbatdoshingizga yetkazish uchun ularni qayta ishlashga bizga cheklangan, bepul ruxsat berasiz. Bu ruxsat faqat shu maqsad uchun va [Maxfiylik siyosati](#maxfiylik)da yozilgan muddatgacha amal qiladi.",
        "Lug'atga video hissa qo'shganingizda alohida rozilik berasiz. Shundagina video saqlanadi va imo-ishora tanishni yaxshilash uchun ishlatiladi. Roziligingizni istalgan payt qaytarib olishingiz mumkin, shunda videoni o'chiramiz.",
        "Faqat o'zingizga tegishli yoki ishlatishga ruxsatingiz bor kontentni yuboring."
      ] },
      { id: 'mulk', h: 'Bizning huquqlarimiz', body: [
        "Phoenix nomi, logotipi, sayt dizayni, dastur kodi va o'qitilgan modellar bizga yoki litsenziya beruvchilarimizga tegishli. Ulardan xizmat doirasida shaxsiy foydalanishingiz mumkin, lekin ruxsatsiz nusxalash, sotish yoki o'z mahsulotingizda ishlatish mumkin emas.",
        "Rus imo-ishora modeli [Slovo](" + SLOVO + ") ma'lumotlar to'plami (CC BY-SA 4.0) asosida o'qitilgan. Uchinchi tomon kutubxonalari va ma'lumotlari o'z litsenziyalari asosida ishlatiladi."
      ] },
      { id: 'reja', h: "Rejalar va to'lov", body: [
        { rows: [
          ['Bepul', "Asosiy funksiyalar bepul, foydalanish limiti bilan. Bepul rejani istalgancha ishlatasiz"],
          ['Pro', "Limitlar kengroq va qo'shimcha imkoniyatlar. Hozir faqat voucher orqali ochiladi"]
        ] },
        "Voucher bir martalik, uni sotish yoki boshqa akkauntga o'tkazish mumkin emas. Suiiste'mol qilingan voucherni bekor qilishimiz mumkin.",
        "Karta orqali to'lov ulanganda narx, to'lov davri, bekor qilish va pulni qaytarish shartlari to'lov sahifasida to'lovdan **oldin** aniq ko'rsatiladi. Narx o'zgarsa, kamida 14 kun oldin xabar beramiz va o'zgarish keyingi to'lov davridan kuchga kiradi. Iste'molchi sifatidagi qonuniy huquqlaringiz har doim saqlanadi."
      ] },
      { id: 'uchinchi', h: 'Uchinchi tomon xizmatlari', body: [
        "Phoenix ba'zi ishlarni ishonchli provayderlar orqali bajaradi: Google bilan kirish va bulutli nutq xizmati (Google LLC), GitHub bilan kirish, xosting va tarmoq provayderlari. Google yoki GitHub bilan kirganingizda ularning o'z shartlari ham amal qiladi ([Google](" + GOOGLE_TOS + "), [GitHub](" + GITHUB_TOS + ")). Ularning ishlashi uchun biz javob bermaymiz, lekin ularni ehtiyotkorlik bilan tanlaymiz."
      ] },
      { id: 'mavjudlik', h: 'Xizmatning ishlashi', body: [
        "Phoenix'ni doim ishlab turishi uchun harakat qilamiz, lekin uzluksiz ishlashini kafolatlay olmaymiz. Xizmat texnik ishlar, server nosozligi yoki internet muammosi sababli vaqtincha to'xtashi mumkin. Funksiyalarni o'zgartirishimiz, yangisini qo'shishimiz yoki ba'zilarini olib tashlashimiz mumkin. Muhim funksiya yopilsa, oldindan xabar beramiz.",
        "Xizmat «boricha» taqdim etiladi. Qonun ruxsat bergan darajada, tanish natijasi aniq, to'liq yoki muayyan maqsadga mos bo'lishini kafolatlamaymiz."
      ] },
      { id: 'javob', h: 'Javobgarlikni cheklash', body: [
        "Qonun ruxsat bergan darajada Phoenix bilvosita zararlar, boy berilgan foyda yoki noto'g'ri tanilgan tarjimaga tayanib qilingan qarorlar oqibati uchun javob bermaydi. Pullik rejada javobgarligimiz oxirgi 12 oyda xizmat uchun to'lagan summangiz bilan cheklanadi.",
        "Bu bo'lim qonun bo'yicha cheklab bo'lmaydigan javobgarlikni, masalan qasddan yoki qo'pol ehtiyotsizlik bilan yetkazilgan zararni cheklamaydi."
      ] },
      { id: 'tugatish', h: "Akkauntni yopish va to'xtatish", body: [
        "Akkauntingizni istalgan payt **Akkaunt** sahifasidagi «Akkauntni o'chirish» tugmasi bilan yoki {email} manziliga yozib yopasiz.",
        "Shartlar jiddiy yoki takroran buzilsa, xizmat yoki boshqa foydalanuvchilarga xavf tug'ilsa yoki qonun talab qilsa, akkauntingizni to'xtatishimiz yoki yopishimiz mumkin. Imkon bo'lsa, sababini aytamiz va e'tiroz bildirish imkonini beramiz."
      ] },
      { id: 'ozgarish', h: "Shartlardagi o'zgarishlar", body: [
        "Xizmat o'zgarsa, Shartlarni yangilashimiz mumkin. Yangi versiya shu sahifada sanasi bilan chiqadi. Muhim o'zgarishlar haqida saytda yoki email orqali kamida 14 kun oldin xabar beramiz. O'zgarishdan keyin ham foydalanishda davom etsangiz, yangi Shartlarni qabul qilgan bo'lasiz."
      ] },
      { id: 'qonun', h: 'Amaldagi qonun', body: [
        "Bu Shartlar O'zbekiston Respublikasi qonunchiligiga muvofiq tartibga solinadi. Kelishmovchilik bo'lsa, avval {email} orqali muzokara yo'li bilan hal qilishga harakat qilamiz. Kelisha olmasak, nizo O'zbekiston Respublikasining vakolatli sudida ko'riladi. Yashash joyingizdagi iste'molchi huquqlarini himoya qiluvchi majburiy qoidalar har doim saqlanadi.",
        "Shartlarning biror bandi haqiqiy emas deb topilsa, qolgan bandlar kuchida qoladi."
      ] },
      { id: 'aloqa', h: "Biz bilan bog'lanish", body: [
        "Shartlar, akkaunt yoki qoidabuzarlik haqida savol va shikoyatlar uchun: {email}"
      ] }
    ]
  },

  ru: {
    title: 'Условия использования',
    lead: 'Phoenix создан, чтобы глухие и слышащие люди могли свободно общаться. Эти условия простым языком объясняют, как можно пользоваться сервисом и какие обязательства есть у нас и у вас. Пожалуйста, прочитайте их перед созданием аккаунта.',
    updated: 'Дата вступления в силу',
    version: 'Версия',
    toc: 'Содержание',
    back: 'Вернуться к регистрации',
    glanceT: 'Коротко',
    glance: [
      ['Phoenix — помощник, а не официальный переводчик.', 'У врача, в суде или в экстренной ситуации зовите квалифицированного переводчика.'],
      ['Уважайте друг друга.', 'Оскорбления, угрозы и непристойности в разговоре запрещены.'],
      ['Ваши слова принадлежат вам.', 'Мы обрабатываем их только для работы сервиса.'],
      ['Аккаунт можно закрыть в любой момент.', 'Никаких штрафов и обязательств.']
    ],
    sections: [
      { id: 'kelishuv', h: 'Об этих условиях', body: [
        'Настоящие Условия использования («Условия») — соглашение между вами и Phoenix («мы», «сервис»). Они распространяются на сайт Phoenix, приложение для Android и серверы, с которыми они работают.',
        'Создавая аккаунт, входя через Google или GitHub или иным образом пользуясь сервисом, вы принимаете эти Условия и [Политику конфиденциальности](#maxfiylik). Если вы не согласны, пожалуйста, не пользуйтесь сервисом.',
        'Чтобы создать аккаунт, вам должно быть не меньше 13 лет. Если вам нет 18, ваш родитель или опекун должен прочитать эти Условия вместе с вами и согласиться с ними.'
      ] },
      { id: 'xizmat', h: 'Что делает сервис', body: [
        'С помощью искусственного интеллекта Phoenix превращает жесты перед камерой в текст, а речь в микрофон — в субтитры, соединяет двух людей в чате и видеозвонке, показывает словарь жестов и упражнения.',
        'Сейчас распознаются русский (РЖЯ) и американский (ASL) жестовые языки. Остальные отмечены «Скоро»: для них работают разговор и набор текста, но жесты пока не распознаются.',
        'Распознавание вероятностное. Модель иногда может неверно распознать слово, пропустить его или неточно составить фразу. Точность зависит от освещения, камеры, скорости и манеры жестов. Важное всегда уточняйте у собеседника.'
      ] },
      { id: 'tarjimon', h: 'Не заменяет официального переводчика', body: [
        'Phoenix облегчает повседневное общение. Он **не заменяет квалифицированного переводчика жестового языка** и не должен быть единственным средством в следующих ситуациях:',
        { list: [
          'медицинский осмотр, диагноз, лекарства или операции;',
          'суд, полиция, нотариус, договоры и другие юридические вопросы;',
          'экзамены, приём на работу и официальные документы;',
          'любая экстренная ситуация с угрозой жизни или здоровью.'
        ] },
        'В экстренной ситуации сразу звоните по номеру **112** (или в экстренную службу вашей страны).'
      ] },
      { id: 'akkaunt', h: 'Ваш аккаунт', body: [
        { list: [
          'Указывайте при регистрации правдивые данные. В разговоре собеседник видит имя из вашего аккаунта.',
          'Один аккаунт принадлежит одному человеку. Не передавайте и не продавайте его.',
          'Берегите пароль и свой аккаунт Google/GitHub. Вы отвечаете за действия, совершённые через ваш аккаунт.',
          'Если заметили, что вашим аккаунтом пользуется кто-то другой, сразу напишите на {email}.'
        ] }
      ] },
      { id: 'qoidalar', h: 'Правила общения', body: [
        'В чате и видеозвонке вы общаетесь с реальным человеком. Строго запрещено:',
        { list: [
          'оскорбления, угрозы, преследование, дискриминация и разжигание ненависти, в том числе по признаку инвалидности, национальности, религии или пола;',
          'нагота, непристойные сцены или насилие в кадре;',
          'любой недопустимый контент, связанный с несовершеннолетними (о таких случаях мы сообщаем в компетентные органы);',
          'запись собеседника без его согласия, распространение скриншотов или раскрытие его личных данных;',
          'выдача себя за другого человека или организацию, мошенничество, спам и реклама;',
          'призывы к незаконной деятельности.'
        ] },
        'Если собеседник нарушает правила, сразу завершите разговор и напишите на {email}, когда это было и что произошло. Мы можем без предупреждения приостановить или закрыть аккаунт нарушителя.'
      ] },
      { id: 'taqiq', h: 'Недопустимое использование', body: [
        'Чтобы Phoenix работал для всех, не делайте следующего:',
        { list: [
          'искусственно засыпать сервер запросами, перегружать его или пытаться вывести из строя;',
          'обходить лимиты бесплатного тарифа, требование входа или другие защиты;',
          'без разрешения обращаться к сервису автоматическими программами (боты, скрейперы) или пытаться скопировать наши модели;',
          'загружать вредоносный код или мешать соединению других пользователей.'
        ] },
        'Если вы нашли уязвимость, напишите на {email}, прежде чем рассказывать о ней публично. Мы не предпринимаем никаких мер против тех, кто сообщает добросовестно.'
      ] },
      { id: 'kontent', h: 'Ваш контент', body: [
        'Текст, жесты и голос остаются вашими. Вы даёте нам ограниченное бесплатное разрешение обрабатывать их только для работы сервиса: распознать, превратить в текст и доставить собеседнику. Это разрешение действует только для этой цели и в сроки, указанные в [Политике конфиденциальности](#maxfiylik).',
        'Добавляя видео в словарь, вы даёте отдельное согласие. Только тогда видео сохраняется и используется для улучшения распознавания. Вы можете отозвать согласие в любой момент, и мы удалим видео.',
        'Отправляйте только контент, который принадлежит вам или который вы вправе использовать.'
      ] },
      { id: 'mulk', h: 'Наши права', body: [
        'Название и логотип Phoenix, дизайн сайта, программный код и обученные модели принадлежат нам или нашим лицензиарам. Вы можете пользоваться ими лично в рамках сервиса, но не копировать, продавать или использовать в своих продуктах без разрешения.',
        'Модель русского жестового языка обучена на наборе данных [Slovo](' + SLOVO + ') (CC BY-SA 4.0). Сторонние библиотеки и данные используются на условиях их лицензий.'
      ] },
      { id: 'reja', h: 'Тарифы и оплата', body: [
        { rows: [
          ['Бесплатный', 'Основные функции бесплатно, с лимитом использования. Пользоваться можно сколько угодно'],
          ['Pro', 'Расширенные лимиты и дополнительные возможности. Сейчас открывается только по ваучеру']
        ] },
        'Ваучер одноразовый, его нельзя продавать или передавать на другой аккаунт. Ваучер, использованный недобросовестно, может быть отменён.',
        'Когда подключится оплата картой, цена, период оплаты, условия отмены и возврата денег будут чётко показаны на странице оплаты **до** платежа. При изменении цены мы предупредим минимум за 14 дней, и новая цена начнёт действовать со следующего периода. Ваши законные права потребителя всегда сохраняются.'
      ] },
      { id: 'uchinchi', h: 'Сторонние сервисы', body: [
        'Часть работы Phoenix выполняется через надёжных поставщиков: вход через Google и облачный речевой сервис (Google LLC), вход через GitHub, хостинг и сетевые провайдеры. При входе через Google или GitHub также действуют их собственные условия ([Google](' + GOOGLE_TOS + '), [GitHub](' + GITHUB_TOS + ')). Мы не отвечаем за их работу, но выбираем их тщательно.'
      ] },
      { id: 'mavjudlik', h: 'Работа сервиса', body: [
        'Мы стараемся, чтобы Phoenix работал всегда, но не можем гарантировать бесперебойную работу. Сервис может временно останавливаться из-за технических работ, сбоев сервера или проблем с интернетом. Мы можем менять функции, добавлять новые или убирать некоторые. Если закрывается важная функция, мы предупредим заранее.',
        'Сервис предоставляется «как есть». В пределах, допускаемых законом, мы не гарантируем, что результат распознавания будет точным, полным или подходящим для определённой цели.'
      ] },
      { id: 'javob', h: 'Ограничение ответственности', body: [
        'В пределах, допускаемых законом, Phoenix не отвечает за косвенные убытки, упущенную выгоду или последствия решений, принятых на основе неверно распознанного перевода. На платном тарифе наша ответственность ограничена суммой, которую вы заплатили за сервис за последние 12 месяцев.',
        'Этот раздел не ограничивает ответственность, которую нельзя ограничить по закону, например за вред, причинённый умышленно или по грубой неосторожности.'
      ] },
      { id: 'tugatish', h: 'Закрытие и приостановка аккаунта', body: [
        'Вы можете закрыть аккаунт в любой момент кнопкой «Удалить аккаунт» на странице **Аккаунт** или написав на {email}.',
        'Мы можем приостановить или закрыть аккаунт при серьёзном или повторном нарушении Условий, при угрозе сервису или другим пользователям, а также если этого требует закон. По возможности мы сообщим причину и дадим возможность возразить.'
      ] },
      { id: 'ozgarish', h: 'Изменения условий', body: [
        'При изменении сервиса мы можем обновлять Условия. Новая версия появится на этой странице с датой. О важных изменениях мы сообщим на сайте или по email минимум за 14 дней. Продолжая пользоваться сервисом после изменения, вы принимаете новые Условия.'
      ] },
      { id: 'qonun', h: 'Применимое право', body: [
        'Эти Условия регулируются законодательством Республики Узбекистан. При разногласиях мы сначала постараемся решить вопрос переговорами через {email}. Если договориться не удастся, спор рассматривается в компетентном суде Республики Узбекистан. Обязательные нормы о защите прав потребителей в вашей стране всегда сохраняются.',
        'Если какой-либо пункт Условий будет признан недействительным, остальные пункты сохраняют силу.'
      ] },
      { id: 'aloqa', h: 'Связаться с нами', body: [
        'Вопросы и жалобы об Условиях, аккаунте или нарушениях: {email}'
      ] }
    ]
  },

  en: {
    title: 'Terms of Use',
    lead: 'Phoenix exists so that deaf and hearing people can talk to each other freely. These terms explain, in plain language, how you may use the service and what you and we each commit to. Please read them before you create an account.',
    updated: 'Effective date',
    version: 'Version',
    toc: 'Contents',
    back: 'Back to sign-up',
    glanceT: 'In short',
    glance: [
      ['Phoenix is an assistant, not a certified interpreter.', 'At the doctor, in court or in an emergency, call a qualified interpreter.'],
      ['Respect each other.', 'Abuse, threats and indecency in conversations are not allowed.'],
      ['What you say stays yours.', 'We process it only to run the service.'],
      ['Close your account any time.', 'No penalties, nothing owed.']
    ],
    sections: [
      { id: 'kelishuv', h: 'About these terms', body: [
        'These Terms of Use ("Terms") are an agreement between you and Phoenix ("we", "the service"). They cover the Phoenix website, the Android app and the servers they work with.',
        'By creating an account, signing in with Google or GitHub, or otherwise using the service, you accept these Terms and the [Privacy Policy](#maxfiylik). If you do not agree, please do not use the service.',
        'You must be at least 13 to create an account. If you are under 18, a parent or guardian must have read these Terms with you and agreed to them.'
      ] },
      { id: 'xizmat', h: 'What the service does', body: [
        'Phoenix uses artificial intelligence to turn signs in front of the camera into text and speech into subtitles, connects two people in a chat and video call, and shows a sign dictionary and practice.',
        'Russian (RSL) and American (ASL) sign languages are recognized today. The others are marked "Coming soon": conversation and typing work for them, but signs are not recognized yet.',
        'Recognition is probabilistic. The model can sometimes misread a word, miss it, or build a sentence inaccurately. Accuracy depends on lighting, the camera, speed and signing style. Always confirm anything important with the person you are talking to.'
      ] },
      { id: 'tarjimon', h: 'Not a substitute for a certified interpreter', body: [
        'Phoenix makes everyday conversation easier. It **does not replace a qualified sign language interpreter** and must not be the only means of communication in these situations:',
        { list: [
          'medical examinations, diagnoses, medication or surgery;',
          'court, police, notaries, contracts and other legal matters;',
          'exams, job interviews and official documents;',
          'any emergency where life or health is at risk.'
        ] },
        'In an emergency, call **112** right away (or the emergency number where you live).'
      ] },
      { id: 'akkaunt', h: 'Your account', body: [
        { list: [
          'Give accurate information when you sign up. In a conversation, the other person sees the name on your account.',
          'One account belongs to one person. Do not share or sell it.',
          'Protect your password and your Google/GitHub account. You are responsible for what happens through your account.',
          'If you notice someone else using your account, write to {email} straight away.'
        ] }
      ] },
      { id: 'qoidalar', h: 'Conversation rules', body: [
        'In chat and video calls you are talking to a real person. The following are strictly prohibited:',
        { list: [
          'abuse, threats, harassment, discrimination and incitement to hatred, including on the basis of disability, ethnicity, religion or sex;',
          'nudity, indecent or violent content on camera;',
          'any inappropriate content involving minors (we report such cases to the authorities);',
          'recording the other person without consent, sharing screenshots of them, or exposing their personal information;',
          'impersonating another person or organization, fraud, spam and advertising;',
          'encouraging illegal activity.'
        ] },
        'If the other person breaks these rules, end the conversation right away and write to {email} with the time and what happened. We may suspend or close the offending account without warning.'
      ] },
      { id: 'taqiq', h: 'Misuse of the service', body: [
        'To keep Phoenix working for everyone, do not:',
        { list: [
          'flood the server with artificial requests, overload it or try to take it down;',
          'get around free plan limits, the sign-in requirement or other protections;',
          'access the service with automated programs (bots, scrapers) without permission, or try to copy our models;',
          'upload malicious code or interfere with other users\' connections.'
        ] },
        'If you find a security vulnerability, write to {email} before making it public. We will take no action against anyone who reports in good faith.'
      ] },
      { id: 'kontent', h: 'Your content', body: [
        'Your text, signs and voice remain yours. You give us a limited, free permission to process them only to run the service: to recognize them, turn them into text and deliver them to the other person. This permission applies only for that purpose and for the periods set out in the [Privacy Policy](#maxfiylik).',
        'When you contribute a video to the dictionary you give separate consent. Only then is the video stored and used to improve recognition. You can withdraw that consent at any time and we will delete the video.',
        'Only send content that is yours or that you have the right to use.'
      ] },
      { id: 'mulk', h: 'Our rights', body: [
        'The Phoenix name and logo, the site design, the software and the trained models belong to us or our licensors. You may use them personally within the service, but not copy, sell or use them in your own products without permission.',
        'The Russian sign language model is trained on the [Slovo](' + SLOVO + ') dataset (CC BY-SA 4.0). Third-party libraries and data are used under their own licenses.'
      ] },
      { id: 'reja', h: 'Plans and payment', body: [
        { rows: [
          ['Free', 'Core features at no cost, with a usage limit. Use it for as long as you like'],
          ['Pro', 'Higher limits and extra features. Currently unlocked by voucher only']
        ] },
        'A voucher can be used once and cannot be sold or moved to another account. We may cancel a voucher that has been misused.',
        'Once card payments are available, the price, billing period, cancellation and refund terms will be shown clearly on the payment page **before** you pay. If a price changes, we will tell you at least 14 days ahead and the change will apply from the next billing period. Your statutory consumer rights always remain.'
      ] },
      { id: 'uchinchi', h: 'Third-party services', body: [
        'Phoenix relies on trusted providers for some of its work: Google sign-in and a cloud speech service (Google LLC), GitHub sign-in, and hosting and network providers. When you sign in with Google or GitHub, their own terms also apply ([Google](' + GOOGLE_TOS + '), [GitHub](' + GITHUB_TOS + ')). We are not responsible for how they operate, but we choose them carefully.'
      ] },
      { id: 'mavjudlik', h: 'Availability', body: [
        'We work to keep Phoenix running at all times, but cannot guarantee uninterrupted service. It may pause for maintenance, server faults or internet problems. We may change features, add new ones or remove some. If an important feature is going away, we will tell you in advance.',
        'The service is provided "as is". To the extent the law allows, we do not guarantee that recognition results will be accurate, complete or fit for a particular purpose.'
      ] },
      { id: 'javob', h: 'Limitation of liability', body: [
        'To the extent the law allows, Phoenix is not liable for indirect losses, lost profits, or the consequences of decisions made on the basis of a misrecognized translation. On a paid plan, our liability is limited to what you paid for the service in the last 12 months.',
        'This section does not limit liability that cannot be limited by law, such as for harm caused intentionally or through gross negligence.'
      ] },
      { id: 'tugatish', h: 'Closing and suspending accounts', body: [
        'You can close your account at any time with the "Delete account" button on the **Account** page or by writing to {email}.',
        'We may suspend or close an account for serious or repeated breaches of these Terms, when it puts the service or other users at risk, or when the law requires it. Where we can, we will tell you why and give you a chance to respond.'
      ] },
      { id: 'ozgarish', h: 'Changes to these terms', body: [
        'If the service changes we may update these Terms. The new version will appear on this page with its date. For important changes we will give at least 14 days\' notice on the site or by email. If you keep using the service after a change, you accept the new Terms.'
      ] },
      { id: 'qonun', h: 'Governing law', body: [
        'These Terms are governed by the laws of the Republic of Uzbekistan. If we disagree, we will first try to settle it by talking it through at {email}. If that fails, the dispute will be heard by the competent court of the Republic of Uzbekistan. Mandatory consumer protection rules where you live always remain.',
        'If any part of these Terms is found invalid, the rest stays in force.'
      ] },
      { id: 'aloqa', h: 'Contact us', body: [
        'Questions and complaints about these Terms, your account or rule breaches: {email}'
      ] }
    ]
  }
};
