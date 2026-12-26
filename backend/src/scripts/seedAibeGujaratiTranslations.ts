import dotenv from 'dotenv';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getAibeQuestionsFromR2 } from '../services/aibeImportPipelineService';

dotenv.config();

const GUJARATI_BY_QUESTION_PREFIX: Record<string, {
  question: string;
  options: string[];
  explanation: string;
}> = {
  'Under Article 32 of the Constitution': {
    question: 'ભારતના બંધારણની કલમ 32 હેઠળ સુપ્રીમ કોર્ટને કોના અમલીકરણ માટે રિટ (writs) જારી કરવાની સત્તા છે?',
    options: ['મૂળભૂત અધિકારો', 'ફક્ત કાનૂની અધિકારો', 'રાજ્યનીતિના માર્ગદર્શક સિદ્ધાંતો', 'બંધારણીય પરંપરાઓ'],
    explanation: 'કલમ 32 હેઠળ મૂળભૂત અધિકારો (ભાગ III) ના અમલીકરણ માટે સુપ્રીમ કોર્ટ હેબિયસ કોર્પસ, મેન્ડેમસ, પ્રોહિબિશન, ક્વો વોરન્ટો અને સર્ટિઓરારી જેવી રિટ જારી કરી શકે છે.',
  },
  'Which Amendment to the Constitution': {
    question: 'ભારતના બંધારણમાં કયા સુધારા દ્વારા આમુખ (Preamble) માં "સમાજવાદી", "બિનસાંપ્રદાયિક" અને "અખંડિતતા" શબ્દો ઉમેરવામાં આવ્યા?',
    options: ['42મો બંધારણીય સુધારો, 1976', '44મો બંધારણીય સુધારો, 1978', '24મો બંધારણીય સુધારો, 1971', '73મો બંધારણીય સુધારો, 1992'],
    explanation: '42મા બંધારણીય સુધારા અધિનિયમ, 1976 દ્વારા આમુખમાં "સમાજવાદી", "બિનસાંપ્રદાયિક" અને "અખંડિતતા" શબ્દો ઉમેરવામાં આવ્યા હતા.',
  },
  'Under the Bharatiya Nyaya Sanhita': {
    question: 'ભારતીય ન્યાય સંહિતા (BNS), 2023 (અને IPC) હેઠળ શરીરના ખાનગી બચાવનો અધિકાર નીચેનામાંથી કયા કિસ્સામાં મૃત્યુ નીપજાવવા સુધી વિસ્તરે છે?',
    options: [
      'બળાત્કાર અથવા અપહરણ કરવાના ઇરાદાથી થયેલો હુમલો',
      'હથિયાર વગરની સામાન્ય ઈજા',
      'મૌખિક બદનક્ષી',
      'દિવસ દરમિયાન સામાન્ય અતિક્રમણ',
    ],
    explanation: 'BNS ની કલમ 38 (IPC કલમ 100 ને અનુરૂપ) મુજબ બળાત્કાર, અપહરણ કે અપહરણના ઇરાદાથી થયેલા હુમલામાં ખાનગી બચાવનો અધિકાર મૃત્યુ નીપજાવવા સુધી વિસ્તરે છે.',
  },
  'An First Information Report (FIR)': {
    question: 'BNSS ની કલમ 173 (CrPC કલમ 154) હેઠળ પ્રથમ માહિતી અહેવાલ (FIR) કોની સાથે સંબંધિત છે?',
    options: ['કોગ્નિઝેબલ ગુનાઓ (પોલીસ અધિકારના ગુનાઓ)', 'નોન-કોગ્નિઝેબલ ગુનાઓ', 'ફક્ત દીવાની વિવાદો', 'કોર્ટની અવમાનના'],
    explanation: 'ફક્ત કોગ્નિઝેબલ ગુનાની માહિતી અંગે જ પોલીસ સ્ટેશનના ઇન્ચાર્જ અધિકારી દ્વારા FIR નોંધવામાં આવે છે.',
  },
  'The doctrine of Res Judicata': {
    question: 'રેસ જ્યુડિકાટા (Res Judicata) નો સિદ્ધાંત સિવિલ પ્રોસિજર કોડ (CPC), 1908 ની કઈ કલમમાં સમાયેલો છે?',
    options: ['કલમ 11', 'કલમ 9', 'કલમ 10', 'કલમ 151'],
    explanation: 'CPC ની કલમ 11 રેસ જ્યુડિકાટાનો સિદ્ધાંત દર્શાવે છે, જે સમાન પક્ષકારો વચ્ચે અગાઉ નક્કી થયેલા મુદ્દા પર ફરીથી દાવો ચલાવતા અટકાવે છે.',
  },
  'Under the Bharatiya Sakshya Adhiniyam': {
    question: 'ભારતીય સાક્ષ્ય અધિનિયમ (BSA), 2023 (અને ભારતીય પુરાવા અધિનિયમ) હેઠળ પોલીસ અધિકારી સમક્ષ કરવામાં આવેલી કબૂલાત:',
    options: [
      'આરોપી વિરુદ્ધ પુરાવા તરીકે ગ્રાહ્ય નથી',
      'હંમેશા મુખ્ય પુરાવા તરીકે ગ્રાહ્ય છે',
      'લેખિતમાં નોંધાયેલ હોય તો ગ્રાહ્ય છે',
      'ફક્ત દીવાની કેસોમાં ગ્રાહ્ય છે',
    ],
    explanation: 'BSA ની કલમ 23(1) (પુરાવા અધિનિયમની કલમ 25) મુજબ પોલીસ અધિકારી સમક્ષ કરેલી કોઈપણ કબૂલાત આરોપી વિરુદ્ધ સાબિત કરી શકાતી નથી.',
  },
  'An agreement without consideration': {
    question: 'અવેજ (Consideration) વગરનો કરાર સામાન્ય રીતે કેવો હોય છે?',
    options: ['રદબાતલ (Void)', 'રદપાત્ર (Voidable)', 'માન્ય (Valid)', 'ગેરકાયદેસર (Illegal)'],
    explanation: 'ભારતીય કરાર અધિનિયમ, 1872 ની કલમ 25 મુજબ અવેજ વગરનો કરાર ચોક્કસ અપવાદો સિવાય રદબાતલ (Void) હોય છે.',
  },
  'Under the Advocates Act, 1961': {
    question: 'એડવોકેટ્સ એક્ટ, 1961 હેઠળ વ્યાવસાયિક ગેરવર્તણૂક બદલ વકીલને સજા કરવાની સત્તા કોની પાસે છે?',
    options: [
      'સ્ટેટ બાર કાઉન્સિલ / BCI ની શિસ્ત સમિતિ',
      'જિલ્લા મેજિસ્ટ્રેટ',
      'રજિસ્ટ્રાર ઓફ કંપનીઝ',
      'પોલીસ કમિશનર',
    ],
    explanation: 'એડવોકેટ્સ એક્ટ, 1961 ની કલમ 35 (અને કલમ 36) હેઠળ સ્ટેટ બાર કાઉન્સિલ અને BCI ની શિસ્ત સમિતિ વકીલ સામે તપાસ કરી સજા કરી શકે છે.',
  },
  'Under Section 89 of the Code of Civil Procedure': {
    question: 'સિવિલ પ્રોસિજર કોડ, 1908 ની કલમ 89 હેઠળ નીચેનામાંથી કયો ADR વિકલ્પ સૂચિબદ્ધ નથી?',
    options: ['સમરી ટ્રાયલ (Summary Trial)', 'આર્બિટ્રેશન (લવાદ)', 'કન્સિલિયેશન (સમાધાન)', 'મીડિએશન (મધ્યસ્થી)'],
    explanation: 'CPC ની કલમ 89 માં આર્બિટ્રેશન, કન્સિલિયેશન, લોક અદાલત સહિત ન્યાયિક સમાધાન અને મીડિએશનનો સમાવેશ થાય છે; સમરી ટ્રાયલ તેમાં નથી.',
  },
  'The rule of "Absolute Liability"': {
    question: 'ભારતમાં "સંપૂર્ણ જવાબદારી" (Absolute Liability) નો નિયમ સુપ્રીમ કોર્ટે કયા કેસમાં પ્રતિપાદિત કર્યો હતો?',
    options: [
      'M.C. Mehta v. Union of India (ઓલિયમ ગેસ લીક કેસ)',
      'Donoghue v. Stevenson',
      'Rylands v. Fletcher',
      'Balfour v. Balfour',
    ],
    explanation: 'M.C. Mehta v. Union of India (1987) માં સુપ્રીમ કોર્ટે Rylands v. Fletcher ના અપવાદો વગર સંપૂર્ણ જવાબદારીનો સિદ્ધાંત વિકસાવ્યો.',
  },
};

async function main() {
  const questions = await getAibeQuestionsFromR2();
  let updated = 0;

  for (const q of questions) {
    const match = Object.entries(GUJARATI_BY_QUESTION_PREFIX).find(([prefix]) =>
      q.question.startsWith(prefix),
    );
    if (match) {
      q.translations = {
        ...(q.translations || {}),
        gu: match[1],
      };
      updated += 1;
    }
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!.trim(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });

  await client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET!.trim(),
    Key: 'aibe/questions.json',
    Body: Buffer.from(JSON.stringify(questions, null, 2), 'utf8'),
    ContentType: 'application/json; charset=utf-8',
  }));

  console.log(`Updated ${updated} questions with Gujarati translations in R2`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed Gujarati translations:', err);
  process.exit(1);
});
