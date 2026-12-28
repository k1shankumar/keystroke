const vocabulary = {
  English: `the of and to in is you that it for on with as this be at one have from or had by word but what some we can out other were all there when up use your how said an each she which do their time if will way about many then them would like so these her long make thing see him two has look more day could go come did my sound no most number who over know water than call first people may down side been now find any new work part take get place made live where after back little only round years came show every good me under name very through just form much great think say help low line before turn cause same mean move right old too does tell boy follow small set put end why again here near add even land read hand high last open give such change away off play spell air hard point world earth house try kind head stand own page should country found answer school grow study still learn plant cover food sun four thought let keep eye never start city tree cross farm story sea draw left late run while press close night real life few stop light since next white children begin walk example ease paper often always music those both mark book letter until mile river car feet care second group carry rain room friend idea mountain once hear cut sure watch color face wood main enough plain girl usual young ready above ever red list though feel talk bird soon body family direct leave song measure door black short wind question happen complete space early half rock order fire morning week green deep street road clear sky field quiet voice table path along window cloud blue gold dream glass ocean bright soft wild stone heart warm smile spring ground north write print key slow cool train view mind road travel sail another across garden between edge build around line shape open more start smooth inside bring small near below`,
  Spanish: `de la que el en los del se las por un para con no una su al lo como más pero sus le ya cuando este sobre entre dos también fue había era muy años hasta desde está mi porque qué todos todo tiempo uno son casa hacer cada día puede bien parte así donde sin vida ciudad mundo madre mirar luz gente bajo nuevo agua ahora noche tiene momento siempre trabajo manos camino sol cielo viento azul ella libro lugar antes ojos fin tarde durante historia forma cuerpo papel grande junto último nombre tierra entonces ver ser mejor mucho lejos campo aire calle amigo palabra año mismo vez pasar verdad mar mientras poco hay joven hora mañana poder alto aquí`,
  French: `le de un et être à il avoir ne je son que se qui ce dans en du elle pour pas vous sur faire plus dire comme mais nous tout avec aller leur ou si jour bien temps encore peu monde venir voir parce grand petit maison même pouvoir deux après bon toujours très vie savoir aussi premier sans alors où prendre entre sous jamais donner main autre nuit eau matin contre ville chemin tête ces chaque rue parole tenir devant ciel soleil monde famille place livre mer lumière près terre travail air porte yeux fleurs couleur avant celle depuis ami jour rien homme vers cette quand dans long année histoire dernier seulement mettre non ici petit maintenant on voix temps ouvrir`,
  German: `der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat dass sie nach wird bei einer um am sind noch wie einem über einen so zum war haben nur oder aber vor zur bis mehr durch man sein wurde sei haben kann habe wir was wenn immer wieder unter schon hier zeit welt stadt nacht haus tag geben kommt ganz land wasser see menschen leben weg schule heute machen freundlich schön viel sonne kleine himmel arbeit buch gut andere hoch hand licht ende morgen blick gehen offen bilden finden schon zusammen groß wort wind alte lesen neu noch unser lange wie sehr jetzt seit weit`,
}
export const languages = Object.keys(vocabulary) as Language[]
export type Language = keyof typeof vocabulary
export type Mode = 'time' | 'words' | 'quote' | 'custom'
export const sets = {
  time: [15, 30, 60, 120],
  words: [10, 25, 50, 100],
  quote: ['Short', 'Medium', 'Long'],
}
export type Options = {
  mode: Mode
  time: number
  words: number
  quote: string
  language: Language
  punctuation: boolean
  numbers: boolean
  custom: string
}
export const defaults: Options = {
  mode: 'time',
  time: 30,
  words: 25,
  quote: 'Short',
  language: 'English',
  punctuation: false,
  numbers: false,
  custom: '',
}
const quotes: Record<string, string[]> = {
  Short: [
    'The first page is a promise. The next one is a little proof that you mean to keep it.',
    'Every morning the sea writes a new letter on the sand, then takes it back before we can reply.',
    'An open window, a quiet room, and the small sound of a sentence finding its way onto paper.',
    'A word in the right place can turn a room full of strangers into a table full of friends.',
  ],
  Medium: [
    'The station clock had stopped at ten past three. Nobody seemed to mind. On the platform a boy was counting the birds on a wire, and the woman selling tea was pouring a second cup for herself.',
    'We followed the river through the hills until the trail gave out. From there we could see our village, small enough to cover with a thumb, and all the familiar roads leading somewhere new.',
    'You can tell a great deal about a town from the way its lights go out. First the little shops, then the square, then the lamps in all the kitchens. Only the baker leaves a light on till morning.',
  ],
  Long: [
    'At the bottom of the old desk I found a box of postcards. Each one showed the same little house from a different point along the shore. In summer the roof was nearly hidden by the trees. In winter a line of smoke curled above the chimney. I laid them out on the floor in the order of the stamps and watched the years go by.',
    'On Sundays my father would take the long way to the market, past the stone bridge and the last few houses on the edge of town. I thought he went that way for the view. It was only years later, when I walked the same road with my daughter, that I realized how much easier it was to talk as we walked side by side.',
  ],
}
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]
export function passage(o: Options, previous = '') {
  if (o.mode === 'custom') return o.custom
  if (o.mode === 'quote') return pick(quotes[o.quote].filter((q) => q !== previous))
  const list = vocabulary[o.language].split(' ')
  const result: string[] = []
  const size = o.mode === 'words' ? o.words : 1100
  let upper = o.punctuation
  let last = ''
  for (let i = 0; i < size; i++) {
    let word = pick(list)
    while (word === last) word = pick(list)
    last = word
    if (o.numbers && (Math.random() < 0.125 || i === 6))
      word = String(Math.floor(Math.random() * 999) + 1)
    if (o.punctuation) {
      if (upper) word = word[0].toUpperCase() + word.slice(1)
      upper = false
      if (i === size - 1 || Math.random() < 0.092) {
        word += pick(['.', '.', '.', '!', '?'])
        upper = true
      } else if (Math.random() < 0.105 || i === 3) word += ','
    }
    result.push(word)
  }
  return result.join(' ')
}
