/* Third layer: consent forms (Marathi, Hindi, English), accounts, disease-wise search,
   patient lists with contacts and WhatsApp, the home overview, and motion. */
(function(){
'use strict';
const VA = window.VA, db = VA.db, mem = VA.mem, U = VA.ui, X = VA.x;
const {h,t,go,toast,sheet,ask,field,datalist,chipsOne,download,csv,clinic,state,dmy,addDays,daysBetween,money,num,sexLabel,ageOf,regLabel,MODES,ls} = U;
const M = VA.m = {};
const pname = id=> (mem.P.get(id)||{name:'?'}).name;
const L3 = [['mr','मराठी'],['hi','हिंदी'],['en','English']];

/* =====================  CONSENT FORMS  ===================== */
/* The wording is a starting draft for the doctor to review; every form can be edited before
   printing, and an edited version can be kept as the clinic's own text. */
const PROC = {
  general:{n:['पंचकर्म (सर्वसाधारण)','पंचकर्म (सामान्य)','Panchakarma (general)'],i:[
    'पंचकर्म म्हणजे शरीरातील वाढलेले दोष बाहेर काढण्यासाठी केली जाणारी शोधन चिकित्सा. यात पूर्वकर्म (स्नेहन, स्वेदन), प्रधान कर्म आणि पश्चात कर्म (संसर्जन क्रम, पथ्य) असे टप्पे असतात. संभाव्य त्रास: अशक्तपणा, चक्कर, मळमळ, पोटात अस्वस्थता, त्वचेवर लालसरपणा; क्वचित अपेक्षेपेक्षा कमी किंवा जास्त शोधन.',
    'पंचकर्म शरीर के बढ़े हुए दोषों को बाहर निकालने की शोधन चिकित्सा है. इसमें पूर्वकर्म (स्नेहन, स्वेदन), प्रधान कर्म और पश्चात कर्म (संसर्जन क्रम, पथ्य) के चरण होते हैं. संभावित तकलीफ़: कमज़ोरी, चक्कर, जी मिचलाना, पेट में बेचैनी, त्वचा पर लाली; कभी-कभी अपेक्षा से कम या अधिक शोधन.',
    'Panchakarma is a purification therapy to remove aggravated doshas from the body. It has stages: preparation (oleation, sudation), the main procedure, and after-care (graded diet and regimen). Possible effects: weakness, giddiness, nausea, abdominal discomfort, redness of skin; occasionally less or more purification than expected.']},
  vamana:{n:['वमन','वमन','Vamana (therapeutic emesis)'],i:[
    'वमन म्हणजे स्नेहन-स्वेदनानंतर औषधी द्रव्ये पाजून नियंत्रित उलट्या करवून वाढलेला कफ दोष बाहेर काढणे. संभाव्य त्रास: अशक्तपणा, चक्कर, घसा किंवा छातीत जळजळ, पोटात अस्वस्थता, अपेक्षेपेक्षा कमी किंवा जास्त वेग, शरीरातील पाणी कमी होणे, रक्तदाबात बदल; क्वचित उलटीत रक्ताचा अंश किंवा ठसका लागणे.',
    'वमन में स्नेहन-स्वेदन के बाद औषधीय द्रव पिलाकर नियंत्रित उल्टियाँ कराई जाती हैं, जिससे बढ़ा हुआ कफ दोष बाहर निकलता है. संभावित तकलीफ़: कमज़ोरी, चक्कर, गले या छाती में जलन, पेट में बेचैनी, अपेक्षा से कम या अधिक वेग, शरीर में पानी की कमी, रक्तचाप में बदलाव; कभी-कभी उल्टी में खून का अंश या साँस की नली में द्रव जाना.',
    'In Vamana, after internal oleation and sudation, medicated drinks are given to induce controlled vomiting that expels aggravated Kapha. Possible effects: weakness, giddiness, burning in the throat or chest, abdominal discomfort, fewer or more bouts than expected, dehydration, change in blood pressure; rarely blood-streaked vomit or aspiration.']},
  virechana:{n:['विरेचन','विरेचन','Virechana (therapeutic purgation)'],i:[
    'विरेचन म्हणजे स्नेहन-स्वेदनानंतर रेचक औषध देऊन जुलाबावाटे वाढलेला पित्त दोष बाहेर काढणे. संभाव्य त्रास: वारंवार जुलाब, अशक्तपणा, चक्कर, पोटात मुरडा, मळमळ किंवा उलटी, शरीरातील पाणी कमी होणे, अपेक्षेपेक्षा कमी किंवा जास्त वेग, गुदभागी आग.',
    'विरेचन में स्नेहन-स्वेदन के बाद रेचक औषधि देकर दस्त के द्वारा बढ़ा हुआ पित्त दोष बाहर निकाला जाता है. संभावित तकलीफ़: बार-बार दस्त, कमज़ोरी, चक्कर, पेट में मरोड़, जी मिचलाना या उल्टी, शरीर में पानी की कमी, अपेक्षा से कम या अधिक वेग, गुदा में जलन.',
    'In Virechana, after oleation and sudation, a purgative medicine is given to expel aggravated Pitta through the bowel. Possible effects: repeated loose motions, weakness, giddiness, abdominal cramps, nausea or vomiting, dehydration, fewer or more motions than expected, soreness around the anus.']},
  basti:{n:['बस्ति (निरूह / अनुवासन)','बस्ति (निरूह / अनुवासन)','Basti (medicated enema)'],i:[
    'बस्ति म्हणजे औषधी काढा (निरूह) किंवा तेल (अनुवासन) मऊ नळीद्वारे गुदमार्गाने देणे. संभाव्य त्रास: पोट फुगणे किंवा मुरडा, शौचाची भावना किंवा जुलाब, औषध लवकर बाहेर येणे किंवा आत राहणे, गुदभागी अस्वस्थता किंवा किरकोळ इजा, अशक्तपणा.',
    'बस्ति में औषधीय काढ़ा (निरूह) या तेल (अनुवासन) नरम नली द्वारा गुदा मार्ग से दिया जाता है. संभावित तकलीफ़: पेट फूलना या मरोड़, शौच की इच्छा या दस्त, औषधि का जल्दी बाहर आना या अंदर रुकना, गुदा में बेचैनी या मामूली चोट, कमज़ोरी.',
    'In Basti, a medicated decoction (Niruha) or oil (Anuvasana) is given through the rectum with a soft nozzle or catheter. Possible effects: abdominal distension or cramps, urge to pass stool or loose motions, early return or retention of the medicine, anal discomfort or minor injury, weakness.']},
  nasya:{n:['नस्य','नस्य','Nasya (nasal medication)'],i:[
    'नस्य म्हणजे चेहऱ्याला मालिश व शेक देऊन नाकपुड्यांत औषधी तेल, तूप, रस किंवा चूर्ण सोडणे. संभाव्य त्रास: शिंका, नाक-घशात जळजळ, डोळ्यांतून पाणी, डोके जड होणे किंवा दुखणे, खोकला, मळमळ.',
    'नस्य में चेहरे की मालिश और सेक के बाद नाक में औषधीय तेल, घी, रस या चूर्ण डाला जाता है. संभावित तकलीफ़: छींकें, नाक-गले में जलन, आँखों से पानी, सिर भारी होना या दर्द, खाँसी, जी मिचलाना.',
    'In Nasya, after facial massage and fomentation, medicated oil, ghee, juice or powder is instilled into the nostrils. Possible effects: sneezing, burning in the nose and throat, watering of the eyes, heaviness of the head or headache, cough, nausea.']},
  rakta:{n:['रक्तमोक्षण (जलौका / सिरावेध)','रक्तमोक्षण (जलौका / सिरावेध)','Raktamokshana (bloodletting)'],i:[
    'रक्तमोक्षण म्हणजे जळू लावून (जलौकावचारण), शिरेतून (सिरावेध) किंवा शृंग/अलाबूद्वारे मर्यादित प्रमाणात दूषित रक्त काढणे. संभाव्य त्रास: वेदना, जास्त वेळ रक्तस्राव, त्या जागी काळेनिळे होणे, खाज किंवा व्रण, चक्कर किंवा भोवळ, जंतुसंसर्ग; क्वचित ॲलर्जी.',
    'रक्तमोक्षण में जोंक लगाकर (जलौकावचारण), शिरा से (सिरावेध) या शृंग/अलाबू द्वारा सीमित मात्रा में दूषित रक्त निकाला जाता है. संभावित तकलीफ़: दर्द, देर तक रक्तस्राव, उस जगह नील पड़ना, खुजली या घाव, चक्कर या बेहोशी, संक्रमण; कभी-कभी एलर्जी.',
    'In Raktamokshana, a limited amount of blood is removed by leech application (Jalaukavacharana), venepuncture (Siravedha) or cupping. Possible effects: pain, prolonged oozing or bleeding, bruising, itching or a wound at the site, giddiness or fainting, infection; rarely allergy.']},
  abhyanga:{n:['स्नेहन-अभ्यंग','स्नेहन-अभ्यंग','Snehana-Abhyanga (oil massage)'],i:[
    'स्नेहन-अभ्यंग म्हणजे कोमट औषधी तेलाने संपूर्ण शरीराला किंवा विशिष्ट भागाला मालिश करणे. संभाव्य त्रास: त्वचेवर खाज, पुरळ किंवा तेलाची ॲलर्जी, अंग जड वाटणे, तेलकट जमिनीवर घसरणे, वेदना तात्पुरती वाढणे.',
    'स्नेहन-अभ्यंग में गुनगुने औषधीय तेल से पूरे शरीर या किसी भाग की मालिश की जाती है. संभावित तकलीफ़: त्वचा पर खुजली, दाने या तेल से एलर्जी, शरीर भारी लगना, चिकनी फ़र्श पर फिसलना, दर्द का अस्थायी रूप से बढ़ना.',
    'Snehana-Abhyanga is massage of the whole body or a part with warm medicated oil. Possible effects: itching, rash or allergy to the oil, a feeling of heaviness, slipping on an oily floor, temporary increase in pain.']},
  swedana:{n:['स्वेदन (बाष्प / पिंड स्वेद)','स्वेदन (बाष्प / पिंड स्वेद)','Swedana (sudation)'],i:[
    'स्वेदन म्हणजे औषधी वाफ किंवा गरम पोटलीने (पत्रपिंड, षष्टिकशाली पिंड) शेक देऊन घाम आणणे. संभाव्य त्रास: चक्कर, अशक्तपणा, तहान, त्वचा लाल होणे, भाजणे किंवा फोड येणे, भोवळ, रक्तदाब कमी होणे.',
    'स्वेदन में औषधीय भाप या गरम पोटली (पत्रपिंड, षष्टिकशाली पिंड) से सेक देकर पसीना लाया जाता है. संभावित तकलीफ़: चक्कर, कमज़ोरी, प्यास, त्वचा लाल होना, जलना या छाले पड़ना, बेहोशी, रक्तचाप कम होना.',
    'Swedana induces sweating with medicated steam or warm boluses (Patra Pinda, Shashtikashali Pinda). Possible effects: giddiness, weakness, thirst, redness of skin, burns or blisters, fainting, fall in blood pressure.']},
  shirodhara:{n:['शिरोधारा','शिरोधारा','Shirodhara'],i:[
    'शिरोधारा म्हणजे कोमट औषधी तेल किंवा द्रव ठरावीक वेळ कपाळावर सतत धारेने सोडणे. संभाव्य त्रास: डोके जड होणे किंवा दुखणे, सर्दी-खोकला, मान आखडणे, उठताना चक्कर, डोळ्यांची जळजळ, झोप येणे.',
    'शिरोधारा में गुनगुना औषधीय तेल या द्रव निश्चित समय तक माथे पर लगातार धार से डाला जाता है. संभावित तकलीफ़: सिर भारी होना या दर्द, सर्दी-खाँसी, गर्दन में अकड़न, उठते समय चक्कर, आँखों में जलन, नींद आना.',
    'In Shirodhara, warm medicated oil or liquid is poured in a continuous stream on the forehead for a fixed time. Possible effects: heaviness of the head or headache, cold and cough, neck stiffness, giddiness on getting up, irritation of the eyes, drowsiness.']},
  sthanik:{n:['स्थानिक बस्ति (कटी / जानु / ग्रीवा)','स्थानिक बस्ति (कटि / जानु / ग्रीवा)','Kati / Janu / Greeva Basti'],i:[
    'स्थानिक बस्ति म्हणजे उडदाच्या पिठाच्या पाळीत दुखऱ्या भागावर कोमट औषधी तेल ठरावीक वेळ धरून ठेवणे. संभाव्य त्रास: त्वचा लाल होणे, गरम तेलाने भाजणे किंवा फोड, त्वचेची जळजळ, वेदना किंवा जखडण तात्पुरती वाढणे.',
    'स्थानिक बस्ति में उड़द के आटे के घेरे में दर्द वाले भाग पर गुनगुना औषधीय तेल निश्चित समय तक रोका जाता है. संभावित तकलीफ़: त्वचा लाल होना, गरम तेल से जलना या छाले, त्वचा में जलन, दर्द या जकड़न का अस्थायी रूप से बढ़ना.',
    'In local Basti, warm medicated oil is retained for a fixed time inside a dough ring over the affected part. Possible effects: redness of skin, burn or blister from warm oil, skin irritation, temporary increase in pain or stiffness.']},
  udvartana:{n:['उद्वर्तन','उद्वर्तन','Udvartana (powder massage)'],i:[
    'उद्वर्तन म्हणजे औषधी चूर्ण किंवा कल्काने शरीरावर खालून वर दिशेने घर्षण करून मालिश करणे. संभाव्य त्रास: त्वचा लाल होणे, ओरखडे, कोरडेपणा, खाज किंवा पुरळ, तात्पुरते अंग दुखणे.',
    'उद्वर्तन में औषधीय चूर्ण या कल्क से शरीर पर नीचे से ऊपर की दिशा में घर्षण के साथ मालिश की जाती है. संभावित तकलीफ़: त्वचा लाल होना, खरोंच, रूखापन, खुजली या दाने, अस्थायी बदन दर्द.',
    'Udvartana is massage with dry herbal powder or paste in the upward direction. Possible effects: redness of skin, scratches, dryness, itching or rash, temporary body ache.']}
};
const DECL = [
 ['वैद्यांनी मला समजेल अशा भाषेत माझा आजार, वरील कर्म, ते का सुचवले आहे, ते कसे केले जाते आणि इतर पर्याय समजावून सांगितले आहेत.',
  'अपेक्षित फायदे आणि वर दिलेले संभाव्य त्रास मला सांगितले आहेत. परिणाम व्यक्तीनुसार वेगळे असू शकतात आणि त्याची हमी देता येत नाही, हे मला समजले आहे.',
  'माझे आजार, चालू औषधे, ॲलर्जी आणि (स्त्रियांसाठी) गर्भावस्था किंवा मासिक पाळीची माहिती मी वैद्यांना दिली आहे.',
  'कर्मापूर्वी, कर्माच्या वेळी आणि नंतर सांगितलेले पथ्य व नियम मी पाळेन आणि कोणताही त्रास झाल्यास लगेच कळवेन.',
  'कर्म सुरू होण्यापूर्वी ही संमती मी केव्हाही मागे घेऊ शकतो/शकते, हे मला माहीत आहे.',
  'हे सर्व समजून घेऊन मी स्वेच्छेने या कर्मासाठी आणि गरज पडल्यास आवश्यक तातडीच्या उपचारासाठी संमती देत आहे.'],
 ['वैद्य ने मुझे समझ में आने वाली भाषा में मेरी बीमारी, उपर्युक्त कर्म, वह क्यों सुझाया गया है, कैसे किया जाता है और अन्य विकल्प समझाए हैं.',
  'अपेक्षित लाभ और ऊपर दी गई संभावित तकलीफ़ें मुझे बताई गई हैं. परिणाम हर व्यक्ति में अलग हो सकते हैं और उनकी गारंटी नहीं दी जा सकती, यह मैं समझता/समझती हूँ.',
  'मैंने अपनी बीमारियों, चालू दवाओं, एलर्जी और (महिलाओं के लिए) गर्भावस्था या मासिक धर्म की जानकारी वैद्य को दी है.',
  'कर्म से पहले, कर्म के समय और बाद में बताए गए पथ्य व नियमों का मैं पालन करूँगा/करूँगी और कोई भी तकलीफ़ होने पर तुरंत बताऊँगा/बताऊँगी.',
  'कर्म शुरू होने से पहले मैं यह सहमति कभी भी वापस ले सकता/सकती हूँ, यह मुझे ज्ञात है.',
  'यह सब समझकर मैं अपनी इच्छा से इस कर्म के लिए और ज़रूरत पड़ने पर आवश्यक आपातकालीन उपचार के लिए सहमति देता/देती हूँ.'],
 ['The doctor has explained to me, in a language I understand, my illness, the above procedure, why it is advised, how it is done, and the alternatives.',
  'I have been told the expected benefits and the possible effects listed above. I understand that results differ from person to person and cannot be guaranteed.',
  'I have informed the doctor about my illnesses, current medicines, allergies and (for women) pregnancy or menstruation.',
  'I will follow the diet and regimen advised before, during and after the procedure, and will report any discomfort at once.',
  'I know that I may withdraw this consent at any time before the procedure begins.',
  'Having understood all this, I give my consent of my own free will for this procedure and, if needed, for necessary emergency treatment.']];
const HIGH = [
 'मला/आम्हाला सांगण्यात आले आहे की रुग्ण अतिजोखीम (हाय रिस्क) गटात आहे; त्याचे कारण वर नमूद केले आहे.\n\nवैद्यांनी समजावून सांगितले आहे की या कारणामुळे वरील उपचारात/कर्मात गुंतागुंत होण्याची शक्यता नेहमीपेक्षा जास्त आहे. यात सध्याचा आजार वाढणे, मोठ्या रुग्णालयात पाठवावे लागणे किंवा दाखल करावे लागणे, आणि क्वचित प्रसंगी जिवाला धोका यांचा समावेश आहे.\n\nपर्यायी उपचार आणि मोठ्या रुग्णालयात जाण्याचा पर्याय आम्हाला सांगण्यात आला आहे. आमच्या सर्व शंकांचे निरसन झाले आहे.\n\nहे सर्व समजून घेऊन आम्ही स्वतःच्या जबाबदारीवर व स्वेच्छेने या उपचारास संमती देत आहोत.',
 'मुझे/हमें बताया गया है कि रोगी उच्च जोखिम (हाई रिस्क) वर्ग में है; उसका कारण ऊपर लिखा गया है.\n\nवैद्य ने समझाया है कि इस कारण उपर्युक्त उपचार/कर्म में जटिलता होने की संभावना सामान्य से अधिक है. इसमें वर्तमान बीमारी का बढ़ना, बड़े अस्पताल में भेजना या भर्ती करना पड़ना, और कभी-कभार जान का ख़तरा शामिल है.\n\nवैकल्पिक उपचार और बड़े अस्पताल में जाने का विकल्प हमें बताया गया है. हमारी सभी शंकाओं का समाधान किया गया है.\n\nयह सब समझकर हम अपनी ज़िम्मेदारी पर और अपनी इच्छा से इस उपचार के लिए सहमति देते हैं.',
 'I/we have been informed that the patient is in a high-risk category, for the reason noted above.\n\nThe doctor has explained that, because of this, the above treatment or procedure carries a higher than usual chance of complications. These include worsening of the present illness, the need for referral or admission to a higher centre, and in rare cases danger to life.\n\nAlternative treatment and the option of going to a higher centre have been explained to us. All our questions have been answered.\n\nHaving understood all this, we give our consent for this treatment of our own free will and on our own responsibility.'];
const RESEARCH = [
 'मला सांगण्यात आले आहे की माझ्या आजाराची माहिती (तक्रारी, तपासणी, रिपोर्ट, चिकित्सा व परिणाम) संशोधन, अध्यापन व प्रकाशनासाठी वापरली जाऊ शकते. त्यात माझे नाव किंवा माझी ओळख पटेल अशी कोणतीही माहिती दिली जाणार नाही.\n\nसहभाग ऐच्छिक आहे. नकार दिल्यास माझ्या उपचारावर कोणताही परिणाम होणार नाही आणि मी ही संमती केव्हाही मागे घेऊ शकतो/शकते.\n\nहे समजून घेऊन मी स्वेच्छेने संमती देत आहे.',
 'मुझे बताया गया है कि मेरी बीमारी की जानकारी (शिकायतें, जाँच, रिपोर्ट, चिकित्सा और परिणाम) शोध, अध्यापन और प्रकाशन के लिए उपयोग की जा सकती है. उसमें मेरा नाम या मेरी पहचान बताने वाली कोई जानकारी नहीं दी जाएगी.\n\nभागीदारी स्वैच्छिक है. मना करने पर मेरे उपचार पर कोई असर नहीं पड़ेगा और मैं यह सहमति कभी भी वापस ले सकता/सकती हूँ.\n\nयह समझकर मैं अपनी इच्छा से सहमति देता/देती हूँ.',
 'I have been informed that information about my illness (complaints, examination, reports, treatment and results) may be used for research, teaching and publication. My name, or any detail that could identify me, will not be given.\n\nTaking part is voluntary. Refusing will not affect my treatment, and I may withdraw this consent at any time.\n\nHaving understood this, I give my consent of my own free will.'];
const CL = {   // labels: [mr, hi, en]
  pkTitle:['पंचकर्म संमतीपत्र','पंचकर्म सहमति पत्र','Informed Consent for Panchakarma'], hiTitle:['अतिजोखीम (हाय रिस्क) संमतीपत्र','उच्च जोखिम (हाई रिस्क) सहमति पत्र','High-Risk Consent'], reTitle:['संशोधन संमतीपत्र','शोध सहमति पत्र','Research Consent'],
  name:['नाव','नाम','Name'], age:['वय / लिंग','आयु / लिंग','Age / sex'], reg:['रजि. नं.','पंजी. क्र.','Reg. no.'], date:['दिनांक','दिनांक','Date'], addr:['गाव / पत्ता','गाँव / पता','Village / address'],
  proc:['कर्म','कर्म','Procedure'], reason:['जोखमीचे कारण','जोखिम का कारण','Reason for high risk'], treat:['उपचार / कर्म','उपचार / कर्म','Treatment / procedure'],
  s1:['रुग्णाची सही / अंगठा','रोगी के हस्ताक्षर / अंगूठा','Patient’s signature / thumb impression'], s2:['नातेवाईकाचे नाव, नाते व सही','रिश्तेदार का नाम, संबंध व हस्ताक्षर','Relative’s name, relation and signature'],
  s3:['साक्षीदाराचे नाव व सही','साक्षी का नाम व हस्ताक्षर','Witness’s name and signature'], s4:['वैद्याची सही','वैद्य के हस्ताक्षर','Doctor’s signature']};
const li = lang=> ({mr:0,hi:1,en:2})[lang];
const customRow = ()=> mem.kv.get('consent_text') || {id:'consent_text',texts:{}};
M.procKey = function(name){ const s = (name||'').toLowerCase();
  const map = [['वमन','vamana'],['विरेचन','virechana'],['कटी','sthanik'],['जानु','sthanik'],['ग्रीवा','sthanik'],['बस्ति','basti'],['बस्ती','basti'],['नस्य','nasya'],['रक्त','rakta'],['जलौका','rakta'],['शिरोधारा','shirodhara'],['पिंड','swedana'],['स्वेद','swedana'],['अभ्यंग','abhyanga'],['स्नेहन','abhyanga'],['उद्वर्तन','udvartana']];
  for(const [k,v] of map) if(s.includes(k)) return v; return 'general'; };
M.consentText = function(kind, proc, lang){
  const i = li(lang), saved = (customRow().texts||{})[kind+'|'+(kind==='pk'?proc:'')+'|'+lang];
  if(saved) return saved;
  if(kind==='high') return HIGH[i]; if(kind==='research') return RESEARCH[i];
  return PROC[proc].i[i]+'\n\n'+DECL[i].map((d,k)=>(k+1)+'. '+d).join('\n');
};
M.consentSheet = function(p, preset){
  const st = Object.assign({kind:'pk',proc:'general',lang:U.lang==='en'?'en':'mr',reason:'',treat:''},preset||{}), C = clinic(), today = U.todayIST();
  sheet((box,close)=>{
    const ta = h('textarea',{style:'min-height:32dvh','aria-label':t('संमतीपत्राचा मजकूर','Consent text')}), extra = h('div');
    const fill = ()=>{ ta.value = M.consentText(st.kind,st.proc,st.lang); };
    const drawExtra = ()=>{ extra.replaceChildren(
      st.kind==='pk' ? field(t('कर्म','Procedure'),h('select',{onchange:e=>{ st.proc=e.target.value; fill(); }},Object.keys(PROC).map(k=>h('option',{value:k,selected:st.proc===k},PROC[k].n[li(U.lang==='en'?'en':'mr')])))) :
      st.kind==='high' ? h('div',{class:'grid'},field(t('जोखमीचे कारण (वय, हृदयरोग, मधुमेह…)','Reason for high risk (age, heart disease, diabetes…)'),h('input',{value:st.reason,maxlength:200,oninput:e=>{ st.reason=e.target.value; }})),
        field(t('उपचार / कर्म','Treatment / procedure'),h('input',{value:st.treat,maxlength:160,oninput:e=>{ st.treat=e.target.value; }}))) : ''); };
    drawExtra(); fill();
    const print = async ()=>{ const body = ta.value.trim(); if(!body) return; const i = li(st.lang), L = k=>CL[k][i];
      const title = st.kind==='pk'?L('pkTitle'):st.kind==='high'?L('hiTitle'):L('reTitle'), line = ()=>h('span',{class:'fillline'});
      const cell = (label,val)=>h('div',null,h('span',{class:'lbl'},label+': '),val||line());
      if(p){ const now = mem.P.get(p.id)||p; await db.put('patients',Object.assign({},now,{consents:(now.consents||[]).concat({kind:st.kind,proc:st.kind==='pk'?st.proc:'',lang:st.lang,date:today})})); }
      close();
      VA.openRx(p||{},{visit_date:today},null,()=>h('div',{class:'a4 consent'},
        C.letterhead==='blank'?h('div',{class:'blank'}):C.letterhead==='text'?h('div',{class:'lhtext'},h('h1',null,C.name),h('p',null,h('b',null,C.doctor),', ',C.quals),h('p',null,C.address)):h('img',{class:'lh',src:'assets/header.webp',alt:C.name}),
        h('h2',{style:'text-align:center;margin:5mm 0 3mm;font-size:15pt;color:#0d3b2a'},title),
        h('div',{class:'pid'},cell(L('name'),p&&p.name),cell(L('age'),p?[ageOf(p,today),sexLabel(p.sex)].filter(x=>x!=='').join(' / '):''),cell(L('date'),dmy(today)),
          cell(L('addr'),p&&p.village),cell(L('reg'),p&&p.reg_no!=null?regLabel(p):(p&&p.old_reg_no)||''),h('div')),
        st.kind==='pk' && h('p',{style:'margin-top:3mm'},h('b',null,L('proc')+': '),PROC[st.proc].n[i]),
        st.kind==='high' && [h('p',{style:'margin-top:3mm'},h('b',null,L('reason')+': '),st.reason||line()),h('p',null,h('b',null,L('treat')+': '),st.treat||line())],
        h('p',{class:'cbody'},body),
        h('div',{class:'signs'},[L('s1'),L('s2'),L('s3'),L('s4')].map((s,k)=>h('div',null,h('div',{class:'sline'}),s,k===3&&h('div',{class:'small'},C.doctor)))))); };
    box.append(h('h2',{style:'margin-bottom:.5rem'},t('संमतीपत्र','Consent form')), p ? h('p',{class:'muted',style:'margin:0 0 .4rem'},p.name) : h('p',{class:'muted small',style:'margin:0 0 .4rem'},t('कोरे पत्र: नाव हाताने लिहिण्यासाठी रिकाम्या ओळी छापल्या जातील.','Blank form: empty lines are printed for writing the name by hand.')),
      chipsOne([['pk',t('पंचकर्म','Panchakarma')],['high',t('हाय रिस्क','High risk')],['research',t('संशोधन','Research')]],st.kind,x=>{ st.kind=x||'pk'; drawExtra(); fill(); }),
      chipsOne(L3,st.lang,x=>{ st.lang=x||'mr'; fill(); }), extra, ta,
      h('p',{class:'small muted'},t('हा मसुदा आहे. मजकूर तपासा, हवा तसा बदला; "हाच मजकूर कायम ठेवा" दाबल्यास पुढे तुमचाच मजकूर येईल.','This is a draft. Check and edit the text; "Keep this text" makes your version the default.')),
      h('div',{class:'row'},h('button',{class:'btn',onclick:close},t('रद्द','Cancel')),
        h('button',{class:'btn',onclick:async()=>{ const row = customRow(), texts = Object.assign({},row.texts); texts[st.kind+'|'+(st.kind==='pk'?st.proc:'')+'|'+st.lang] = ta.value.trim(); await db.put('kv',Object.assign({},row,{texts})); toast(t('मजकूर कायम ठेवला','Text kept')); }},t('हाच मजकूर कायम ठेवा','Keep this text')),
        h('button',{class:'btn primary grow',onclick:print},t('A4 पूर्वावलोकन','A4 preview'))));
  });
};
M.consentHist = function(p){
  const c = (mem.P.get(p.id)||p).consents||[]; if(!c.length) return null;
  return h('div',{class:'hist'},h('p',null,h('b',null,t('संमतीपत्रे','Consent forms'))),c.slice(-8).map(x=>h('p',null,'• '+dmy(x.date)+', '+(x.kind==='pk'?PROC[x.proc||'general'].n[0]:x.kind==='high'?t('हाय रिस्क','High risk'):t('संशोधन','Research')))));
};

/* =====================  ACCOUNTS  ===================== */
const EXP = ['औषधी द्रव्य / कच्चा माल','भाडे','वीज / पाणी','पगार','उपकरणे','देखभाल / दुरुस्ती','जाहिरात','प्रवास','इतर'];
const cashRows = ()=> [...mem.kv.values()].filter(r=>String(r.id).indexOf('cash:')===0 && !r.deleted);
const payDate = (v,d)=> v.paid_on || d;
async function ledger(){                                   // collections by the month the money came in
  const mo = new Map(), get = k=>{ if(!mo.has(k)) mo.set(k,{opd:0,pk:0,other:0,exp:0}); return mo.get(k); };
  for(const v of await db.all('visits')) if(!v.deleted && v.status!=='waiting' && v.fee_mode!=='due' && num(v.fee)) get(payDate(v,v.visit_date).slice(0,7)).opd += num(v.fee);
  for(const s of await db.all('pk')) if(!s.deleted && s.fee_mode!=='due' && num(s.fee)) get(payDate(s,s.session_date).slice(0,7)).pk += num(s.fee);
  for(const c of cashRows()) get(c.date.slice(0,7))[c.kind==='income'?'other':'exp'] += num(c.amount);
  return mo;
}
function cashSheet(row, done){
  const isNew = !row.id, c = Object.assign({kind:'expense',date:U.todayIST(),category:'',amount:'',mode:'cash',note:''},row);
  sheet((box,close)=>{
    const cat = h('input',{value:c.category,maxlength:60,autocomplete:'off',placeholder:t('प्रकार निवडा किंवा लिहा','Pick or type a category'),oninput:e=>{ c.category=e.target.value; }});
    const used = [...new Set(cashRows().map(r=>r.category).filter(Boolean))].slice(0,6), pool = used.concat(EXP.filter(x=>!used.includes(x)));
    const inp = (k,a)=> h('input',Object.assign({value:c[k]==null?'':c[k],autocomplete:'off',oninput:e=>{ c[k]=e.target.value; }},a||{}));
    box.append(h('h2',{style:'margin-bottom:.5rem'},isNew?t('नवीन नोंद','New entry'):t('नोंद बदला','Edit entry')),
      chipsOne([['expense',t('खर्च','Expense')],['income',t('इतर जमा','Other income')]],c.kind,x=>{ c.kind=x||'expense'; }),
      h('div',{class:'grid tight'},field(t('दिनांक','Date'),inp('date',{type:'date',max:U.todayIST()})),field(t('रक्कम','Amount'),inp('amount',{inputmode:'decimal',placeholder:'₹',autofocus:isNew}))),
      field(t('प्रकार','Category'),cat), h('div',{class:'chips'},pool.slice(0,10).map(x=>h('button',{type:'button',class:'chip',onclick:()=>{ c.category = cat.value = x; }},x))),
      chipsOne([['cash',t('रोख','Cash')],['upi','UPI']],c.mode,x=>{ c.mode=x||'cash'; }), field(t('टीप','Note'),inp('note',{maxlength:200})),
      h('div',{class:'row'},!isNew && h('button',{class:'btn danger',onclick:async()=>{ if(await ask(t('ही नोंद हटवायची?','Delete this entry?'),t('हटवा','Delete'),true)){ await db.put('kv',Object.assign({},c,{deleted:true})); close(); done(); } }},t('हटवा','Delete')),
        h('button',{class:'btn grow',onclick:close},t('रद्द','Cancel')),
        h('button',{class:'btn primary grow',onclick:async()=>{ c.amount = String(c.amount||'').trim(); c.category = (c.category||'').trim() || t('इतर','Other');
          if(!/^\d+(\.\d{1,2})?$/.test(c.amount) || !num(c.amount)) return toast(t('रक्कम आकड्यात लिहा','Enter the amount as a number')); if(!c.date) return toast(t('दिनांक निवडा','Pick the date'));
          if(!c.id) c.id = 'cash:'+db.uuid(); await db.put('kv',c); close(); toast(t('नोंद जतन झाली','Entry saved')); done(); }},t('जतन करा','Save'))));
  });
}
let accMonth = null;
async function viewAccounts(){
  const m = U.main(); m.replaceChildren(); const today = U.todayIST(); if(!accMonth) accMonth = today.slice(0,7);
  const L = await ledger(), cur = L.get(accMonth) || {opd:0,pk:0,other:0,exp:0}, inc = cur.opd+cur.pk+cur.other;
  m.append(h('div',{class:'day'},h('h2',{class:'grow'},t('हिशोब','Accounts')),
    h('input',{type:'month',value:accMonth,max:today.slice(0,7),'aria-label':t('महिना','Month'),onchange:e=>{ accMonth = e.target.value||today.slice(0,7); viewAccounts(); }}),
    h('button',{class:'btn primary',onclick:()=>cashSheet({},viewAccounts)},'＋ '+t('खर्च / जमा','Expense / income'))));
  m.append(h('div',{class:'tiles'},
    h('div',{class:'tile'},h('b',null,money(cur.opd)),h('span',null,t('ओपीडी फी जमा','OPD fees collected'))),
    h('div',{class:'tile'},h('b',null,money(cur.pk)),h('span',null,t('पंचकर्म जमा','Panchakarma collected'))),
    h('div',{class:'tile'},h('b',null,money(cur.other)),h('span',null,t('इतर जमा','Other income'))),
    h('div',{class:'tile'},h('b',null,money(inc)),h('span',null,t('एकूण जमा','Total income'))),
    h('div',{class:'tile'},h('b',{class:'due'},money(cur.exp)),h('span',null,t('खर्च','Expenses'))),
    h('div',{class:'tile'},h('b',{class:inc-cur.exp<0?'due':''},(inc-cur.exp<0?'−':'')+money(Math.abs(inc-cur.exp))),h('span',null,t('शिल्लक (जमा − खर्च)','Balance (income − expenses)')))));
  const rows = cashRows().filter(r=>r.date.slice(0,7)===accMonth).sort((a,b)=>b.date.localeCompare(a.date));
  const byCat = new Map(); rows.filter(r=>r.kind!=='income').forEach(r=>byCat.set(r.category,(byCat.get(r.category)||0)+num(r.amount)));
  const cats = [...byCat.entries()].sort((a,b)=>b[1]-a[1]).map(([label,value])=>({label,value}));
  if(cats.length){ const c = X.barList(t('खर्चाचे प्रकार','Expenses by category'),cats,money); if(c) m.append(c); }
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.3rem'},t('या महिन्याच्या नोंदी','Entries this month')+' ('+rows.length+')'),
    rows.length ? h('div',{class:'list'},rows.map(r=>h('button',{class:'item',onclick:()=>cashSheet(Object.assign({},r),viewAccounts)},
      h('span',{class:'grow'},h('b',null,r.category),h('span',{class:'muted small'},[dmy(r.date),r.kind==='income'?t('जमा','Income'):t('खर्च','Expense'),t(...MODES[r.mode||'cash']),r.note].filter(Boolean).join(', '))),
      h('span',{class:'amt '+(r.kind==='income'?'':'due')},(r.kind==='income'?'+':'−')+money(r.amount)))))
    : h('p',{class:'empty'},t('या महिन्यात खर्च किंवा इतर जमा नोंदलेले नाही. फी आणि पंचकर्म जमा भेटींमधून आपोआप येतात.','No expenses or other income recorded this month. Fees and Panchakarma collections come from visits automatically.'))));
  /* last 12 months */
  const y = +today.slice(0,4), mo = +today.slice(5,7), months = [];
  for(let i=11;i>=0;i--){ let mm = mo-i, yy = y; while(mm<1){ mm+=12; yy--; } const k = yy+'-'+String(mm).padStart(2,'0'), v = L.get(k)||{opd:0,pk:0,other:0,exp:0}; months.push({k,label:String(mm).padStart(2,'0')+'-'+yy,inc:v.opd+v.pk+v.other,v}); }
  const head = [t('महिना','Month'),t('ओपीडी','OPD'),t('पंचकर्म','Panchakarma'),t('इतर','Other'),t('एकूण जमा','Income'),t('खर्च','Expenses'),t('शिल्लक','Balance')];
  const table = months.map(x=>[x.label,x.v.opd,x.v.pk,x.v.other,x.inc,x.v.exp,x.inc-x.v.exp]);
  m.append(X.colChart(t('१२ महिन्यांतील खर्च','Expenses over 12 months'),months.map(x=>({label:x.label.slice(0,2),full:x.label,value:x.v.exp})),money),
    h('div',{class:'card'},h('div',{class:'row',style:'margin-bottom:.4rem'},h('h3',{class:'grow'},t('१२ महिन्यांचा हिशोब','12-month statement')),
      h('button',{class:'btn',onclick:()=>download('hishob-'+today+'.csv',csv([head].concat(table)),'text/csv')},t('Excel फाईल','Excel file'))),
      h('div',{class:'tablewrap'},h('table',{class:'t'},h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),
        h('tbody',null,table.slice().reverse().map(r=>h('tr',null,r.map((c,i)=>h('td',{class:i?'right':''},i?money(c).replace('₹-','−₹'):c)))))))),
    h('p',{class:'small muted'},t('जमा रक्कम ज्या महिन्यात मिळाली त्या महिन्यात धरली जाते. "शिल्लक" म्हणजे नोंदवलेले जमा वजा नोंदवलेला खर्च; तो कर हिशोब किंवा नफा नाही.','Income is counted in the month it was received. "Balance" is recorded income minus recorded expenses; it is not a tax statement or profit.')));
}
VA.views.accounts = viewAccounts;

/* =====================  DISEASE-WISE SEARCH (works on the Reports page)  ===================== */
const F = M.F = {q:'',rx:'',village:'',sex:'',a1:'',a2:''};
M.filterOn = ()=> !!(F.q||F.rx||F.village||F.sex||F.a1!==''||F.a2!=='');
M.applyFilter = function(visits){
  if(!M.filterOn()) return visits;
  const q = F.q.trim().toLowerCase(), rx = F.rx.trim().toLowerCase(), vil = F.village.trim().toLowerCase();
  return visits.filter(v=>{ const p = mem.P.get(v.patient_id); if(!p) return false;
    if(q && [v.dx_ayur,v.dx_modern,(v.complaints||[]).join(' '),v.complaint_note].join(' ').toLowerCase().indexOf(q)<0) return false;
    if(rx && !(v.rx||[]).some(r=>(r.name||'').toLowerCase().indexOf(rx)>=0)) return false;
    if(vil && (p.village||'').toLowerCase().indexOf(vil)<0) return false;
    if(F.sex && p.sex!==F.sex) return false;
    const a = ageOf(p,v.visit_date);
    if(F.a1!=='' && !(a!=='' && a>=+F.a1)) return false; if(F.a2!=='' && !(a!=='' && a<=+F.a2)) return false;
    return true; });
};
M.filterBar = function(redraw){
  const mk = (k,ph,a)=> h('input',Object.assign({value:F[k],placeholder:ph,autocomplete:'off',oninput:e=>{ F[k]=e.target.value; },onkeydown:e=>{ if(e.key==='Enter') redraw(); }},a||{}));
  const dl = datalist('dl-fdx','dx_ayur',mem.top('dx_modern',60));
  return h('details',{class:'card noprint',open:M.filterOn()},h('summary',null,t('आजारानुसार शोध व गाळणी','Search by disease and filters')+(M.filterOn()?' ●':'')),
    h('div',{class:'grid'},field(t('निदान किंवा तक्रार','Diagnosis or complaint'),mk('q',t('उदा. अम्लपित्त','e.g. Amlapitta'),{list:dl})),field(t('औषध','Medicine'),mk('rx','',{list:datalist('dl-rx','rx')})),field(t('गाव','Village'),mk('village','',{list:datalist('dl-village','village')}))),
    h('div',{class:'row'},h('div',{style:'width:92px'},mk('a1',t('वय पासून','Age from'),{inputmode:'numeric','aria-label':t('वय पासून','Age from')})),h('div',{style:'width:92px'},mk('a2',t('वय पर्यंत','Age to'),{inputmode:'numeric','aria-label':t('वय पर्यंत','Age to')})),
      h('div',{class:'grow'},chipsOne(Object.keys(U.SEX).map(k=>[k,sexLabel(k)]),F.sex,x=>{ F.sex=x; }))),
    h('div',{class:'row'},h('button',{class:'btn primary grow',onclick:redraw},t('शोधा','Search')),
      M.filterOn() && h('button',{class:'btn',onclick:()=>{ Object.assign(F,{q:'',rx:'',village:'',sex:'',a1:'',a2:''}); redraw(); }},t('गाळणी काढा','Clear filters'))));
};
/* follow-up outcome of the visits shown, and the patient list with its actions */
M.reportsMore = function(m, visits){
  const today = U.todayIST(), withF = visits.filter(v=>v.followup_date);
  if(withF.length){ let back = 0, due = 0, missed = 0;
    withF.forEach(v=>{ const st = mem.stat.get(v.patient_id); if(st && st.last>v.visit_date) back++; else if(v.followup_date>=today) due++; else missed++; });
    const c = X.barList(t('फॉलो-अप स्थिती','Follow-up status')+' ('+withF.length+')',[{label:t('परत आले','Came back'),value:back},{label:t('तारीख यायची आहे','Date still ahead'),value:due},{label:t('आले नाहीत','Did not come'),value:missed}].filter(x=>x.value));
    if(c){ c.classList.add('noprint'); m.append(c); } }
  const byP = new Map(); visits.forEach(v=>{ const e = byP.get(v.patient_id)||{n:0,last:null}; e.n++; if(!e.last || v.visit_date>=e.last.visit_date) e.last = v; byP.set(v.patient_id,e); });
  const list = [...byP.entries()].map(([id,e])=>({p:mem.P.get(id),n:e.n,last:e.last})).filter(x=>x.p).sort((a,b)=>b.last.visit_date.localeCompare(a.last.visit_date));
  if(!list.length) return;
  const withMob = list.filter(x=>/^\d{10}$/.test(x.p.mobile||''));
  const contacts = ()=> csv([[t('नाव','Name'),t('मोबाईल','Mobile'),t('गाव','Village'),t('रजि. नं.','Reg. no.'),t('शेवटची भेट','Last visit'),t('निदान','Diagnosis'),t('उपशय','Result')]].concat(list.map(x=>[x.p.name,x.p.mobile||'',x.p.village||'',x.p.reg_no!=null?regLabel(x.p):(x.p.old_reg_no||''),dmy(x.last.visit_date),[x.last.dx_ayur,x.last.dx_modern].filter(Boolean).join(' / '),x.last.outcome||''])));
  const vcf = ()=> withMob.map(x=>['BEGIN:VCARD','VERSION:3.0','FN:'+(clinic().vcf_prefix||'VA')+' '+x.p.name.replace(/[\r\n;,]/g,' ')+(x.p.village?' ('+x.p.village.replace(/[\r\n;,]/g,' ')+')':''),'TEL;TYPE=CELL:+91'+x.p.mobile,'END:VCARD'].join('\r\n')).join('\r\n')+'\r\n';
  m.append(h('div',{class:'card noprint'},h('h3',{style:'margin-bottom:.3rem'},t('रुग्ण यादी','Patient list')+' ('+list.length+')'),
    h('div',{class:'chips'},
      h('button',{class:'btn',onclick:()=>download('patients-contacts-'+today+'.csv',contacts(),'text/csv')},t('Excel (नाव व संपर्क)','Excel (names and contacts)')),
      h('button',{class:'btn',disabled:!withMob.length,onclick:()=>download('patients-'+today+'.vcf',vcf(),'text/vcard')},t('फोन contacts फाईल','Phone contacts file')+' ('+withMob.length+')'),
      h('button',{class:'btn primary',disabled:!withMob.length,onclick:()=>M.waQueue(withMob.map(x=>x.p))},t('WhatsApp संदेश','WhatsApp message'))),
    h('div',{class:'list'},list.slice(0,60).map(x=>h('button',{class:'item',onclick:()=>go('visit',{pid:x.p.id,vid:x.last.id})},
      h('span',{class:'grow'},h('b',null,x.p.name),h('span',{class:'muted small'},[[ageOf(x.p)!==''?ageOf(x.p)+t(' वर्षे',' y'):'',sexLabel(x.p.sex)].filter(Boolean).join(' / '),x.p.village,x.last.dx_ayur||x.last.dx_modern,x.last.outcome].filter(Boolean).join(', '))),
      h('span',{class:'small muted right'},dmy(x.last.visit_date),h('br'),t('भेटी ','visits ')+x.n)))),
    list.length>60 && h('p',{class:'small muted'},t('पहिले ६० दाखवले. पूर्ण यादी Excel फाईलमध्ये मिळेल.','First 60 shown. The Excel file has the full list.'))));
};
/* one message, sent one patient at a time by your own tap: no API, no automatic sending */
M.waQueue = function(patients){
  const C = clinic(), ok = patients.filter(p=>!p.no_wa), skipped = patients.length-ok.length, sent = new Set();
  sheet((box,close)=>{
    const ta = h('textarea',{rows:4,maxlength:900,placeholder:t('संदेश लिहा (रुग्णाचे नाव किंवा आजार लिहू नका)','Write the message (no patient name or illness)')}); ta.value = C.wa_broadcast||'';
    const rows = h('div',{class:'list'});
    const draw = ()=> rows.replaceChildren(...ok.slice(0,300).map(p=>h('div',{class:'item'},h('span',{class:'grow'},h('b',null,p.name),h('span',{class:'muted small'},p.mobile)),
      h('a',{class:'btn wa',href:'https://wa.me/91'+p.mobile+'?text='+encodeURIComponent(ta.value.trim()),target:'_blank',rel:'noopener',onclick:e=>{ if(!ta.value.trim()){ e.preventDefault(); return toast(t('आधी संदेश लिहा','Write the message first')); } sent.add(p.id); setTimeout(draw,300); }},sent.has(p.id)?'✓ '+t('पुन्हा','Again'):t('पाठवा','Send')))));
    ta.addEventListener('change',async()=>{ await db.put('kv',Object.assign(clinic(),{wa_broadcast:ta.value.trim()})); draw(); });
    draw();
    box.append(h('h2',{style:'margin-bottom:.4rem'},t('WhatsApp संदेश','WhatsApp message')+' ('+ok.length+')'),ta,
      h('p',{class:'small muted'},t('"पाठवा" दाबल्यावर त्या रुग्णाचे WhatsApp संदेशासह उघडते; Send तुम्ही दाबायचे. एकाच वेळी सर्वांना पाठवायचे असेल तर "फोन contacts फाईल" फोनमध्ये import करा आणि WhatsApp मध्ये New broadcast वापरा (एका यादीत २५६ पर्यंत; ज्यांनी तुमचा नंबर सेव्ह केला आहे त्यांनाच मिळतो).','"Send" opens that patient’s WhatsApp with the message; you press Send. To reach everyone at once, import the phone contacts file and use New broadcast in WhatsApp (up to 256 per list; only people who saved your number receive it).')),
      skipped>0 && h('p',{class:'small muted'},skipped+t(' रुग्णांनी WhatsApp संदेश नको सांगितले आहे; ते वगळले.',' patients asked for no WhatsApp messages and are left out.')),
      rows, h('button',{class:'btn block',style:'margin-top:.6rem',onclick:close},t('बंद','Close')));
  });
};

/* =====================  HOME OVERVIEW  ===================== */
M.hero = async function(){
  const today = U.todayIST(), ms = today.slice(0,8)+'01', C = clinic();
  const month = (await db.byIndex('visits','visit_date',IDBKeyRange.bound(ms,today))).filter(v=>!v.deleted && v.status!=='waiting' && mem.P.has(v.patient_id));
  const pk = (await db.byIndex('pk','session_date',IDBKeyRange.bound(ms,today))).filter(s=>!s.deleted);
  const coll = month.concat(pk).filter(v=>v.fee_mode!=='due').reduce((s,v)=>s+num(v.fee),0);
  const dx = X.tally(month,v=>(v.dx_ayur||v.dx_modern||'').trim()).slice(0,4), due = (await U.followupsDue(today)).length;
  const stat = (n,label,fmt)=> h('div',null,h('b',{'data-n':n,'data-money':fmt?'1':null},fmt?money(n):n),h('span',null,label));
  const el = h('section',{class:'hero','aria-label':t('या महिन्याचा आढावा','This month at a glance')},
    h('span',{class:'leaf l1'}),h('span',{class:'leaf l2'}),h('span',{class:'leaf l3'}),
    h('div',{class:'hero-in'},h('span',{class:'coin big'}),
      h('div',{class:'grow'},h('p',{class:'hi'},t('नमस्कार, ','Namaskar, ')+C.doctor),
        h('div',{class:'hstats'},stat(month.length,t('या महिन्यात भेटी','visits this month')),stat(month.filter(v=>(mem.stat.get(v.patient_id)||{}).first===v.visit_date).length,t('नवीन रुग्ण','new patients')),stat(coll,t('या महिन्यात जमा','collected this month'),true),stat(due,t('फॉलो-अप बाकी','follow-ups due'))))),
    dx.length>0 && h('div',{class:'chips hdx'},h('span',{class:'small'},t('या महिन्यात जास्त:','Most this month:')),dx.map(d=>h('button',{type:'button',class:'chip',onclick:()=>{ Object.assign(F,{q:d.label,rx:'',village:'',sex:'',a1:'',a2:''}); go('reports'); }},d.label+' '+d.value))));
  if(window.matchMedia('(hover:hover) and (pointer:fine)').matches){
    el.addEventListener('pointermove',e=>{ const r = el.getBoundingClientRect(); el.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*7+'deg'); el.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*7+'deg'); });
    el.addEventListener('pointerleave',()=>{ el.style.setProperty('--ry','0deg'); el.style.setProperty('--rx','0deg'); });
  }
  M.count(el); return el;
};

/* =====================  MOTION  ===================== */
const calm = ()=> document.documentElement.dataset.motion==='low' || window.matchMedia('(prefers-reduced-motion:reduce)').matches;
M.count = function(root){                                  // numbers run up to their value
  if(calm()) return;
  (root||document).querySelectorAll('.tile b, .hero b[data-n]').forEach(b=>{
    const raw = b.dataset.n!=null ? b.dataset.n : (b.textContent.match(/^[−-]?₹?[\d,]+$/) ? b.textContent.replace(/[^\d]/g,'') : null);
    if(raw==null || b.dataset.done) return; const n = +raw; if(!isFinite(n) || n<=0) return;
    const final = b.textContent, isMoney = final.indexOf('₹')>=0, t0 = performance.now(); b.dataset.done = '1';
    const step = now=>{ const k = Math.min(1,(now-t0)/650), v = Math.round(n*(1-Math.pow(1-k,3)));
      b.textContent = k>=1 ? final : (isMoney ? final.replace(/[\d,]+/,v.toLocaleString('en-IN')) : String(v)); if(k<1) requestAnimationFrame(step); };
    requestAnimationFrame(step); });
};
M.after = ()=> M.count(U.main());
M.burst = function(){                                      // a brief tick when a visit is saved
  if(calm()) return; const b = h('div',{class:'burst','aria-hidden':'true'},h('span',null,'✓')); document.body.append(b); setTimeout(()=>b.remove(),800);
};
M.setupExtra = function(m){
  const root = document.documentElement;
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('ॲनिमेशन','Animation')),
    chipsOne([['full',t('पूर्ण','Full')],['low',t('कमी (जुन्या फोनसाठी)','Low (for older phones)')]],ls.get('va-motion')||'full',x=>{ x=x||'full'; ls.set('va-motion',x); if(x==='low') root.dataset.motion='low'; else delete root.dataset.motion; })));
};
if(ls.get('va-motion')==='low') document.documentElement.dataset.motion = 'low';
})();
