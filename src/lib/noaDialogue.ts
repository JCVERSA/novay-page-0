import type {
  AnimeReaction,
  MascotActionEvent,
  MascotEmotion,
  MascotZone,
} from './mascotEngine';
import { SECTION_DIALOGUE_BANKS, type ZoneWhisperEntry } from './noaSectionDialogues';

export { SECTION_DIALOGUE_BANKS, type ZoneWhisperEntry };

export const EMOTION_DIALOGUE: Record<MascotEmotion, readonly string[]> = {
  neutral: [
    'Toujours avec toi, à ton rythme.',
    'Prêt à explorer NoVaY quand tu veux !',
    'Un épisode chill pour commencer ?',
    'Je veille sur ton marathon animé.',
    'VF ou VOSTFR, je suis partant !',
    'Tout est fluide et prêt sur Android.',
    'Pas de pub, juste tes histoires préférées.',
    'Tu cherches une pépite shōnen ou romance ?',
    'Pose un curseur près de moi pour jouer !',
    'Astuce : clic droit sur moi pour une surprise.',
  ],
  happy: [
    'On continue la série ensemble ?',
    'Bonne séance sur NoVaY !',
    'Je garde un œil sur tes nouvelles sorties !',
    'Toujours là pour ton prochain épisode.',
    'Rien de tel qu’un opening qui met la pêche !',
    'Ta bibliothèque prend déjà belle allure.',
    'Zéro coupure, 100 % bonne humeur !',
    'Un petit clic et la magie opère ♪',
    'La queue qui frétille, c’est bon signe !',
    'Prêt pour un arc complet sans interruption.',
  ],
  excited: [
    'À ton rythme, mais sans aucune pub !',
    'Tes animés partout avec toi, même hors ligne !',
    '1080p ultra fluide, zéro compromis !',
    'Épisode suivant prêt en un éclair !',
    'Ça sent le combat final d’anthologie !',
    'Hyper chaud pour lancer la lecture !',
    'Mes oreilles vibrent déjà devant l’action !',
    'Un marathon sans pub, c’est le vrai luxe.',
    'Enchaîne les épisodes comme un pro !',
    'Le lecteur démarre au quart de tour !',
  ],
  starry: [
    'Des étoiles plein les yeux !',
    'Ce nouvel arc s’annonce légendaire !',
    'Animation aux petits oignons, j’adore !',
    'Qualité au sommet, zéro compromis !',
    'Oh ! Regarde la netteté de ce rendu !',
    'Un épisode 10/10 droit devant !',
    'Mes pupilles brillent comme un Sakuga !',
    'Tu viens de débloquer une scène culte !',
    'Cet anime mérite carrément tes favoris !',
    'C’est beau comme un ciel d’été japonais.',
  ],
  love: [
    'Coup de cœur immédiat ♡',
    'Merci pour cette douce attention !',
    'Celui-là file direct dans les favoris ♡',
    'Un Kitsune chouchouté ne t’oublie jamais !',
    'Trop d’amour… mes joues rougissent !',
    'La romance + la 1080p, duo gagnant ♡',
    'Continue comme ça et je ronronne !',
    'Mon cœur fait doki-doki à chaque caresse !',
    'Tu sais vraiment comment prendre soin de moi.',
    'Ton animé préféré mérite un petit cœur ♡',
  ],
  curious: [
    'Oh ? Qu’est-ce qu’on regarde ce soir ?',
    'Je pars en repérage par là !',
    'Hmm… VF ou VOSTFR pour cet épisode ?',
    'Tu testes quel onglet du téléphone ?',
    'Mes oreilles ont capté un nouvel animé !',
    'Laisse-moi jeter un œil à ton catalogue…',
    'Tiens, un titre intrigant dans Explorer !',
    'Tu préfères la grille 2×2 ou compacte ?',
    'On explore une nouvelle collection ?',
    'Curieux de voir ton prochain favori !',
  ],
  smug: [
    'Fluide, gratuit, sans pub. La classe.',
    'Avoue que le style NoVaY en jette.',
    'Tout est sous contrôle, chef Kitsune !',
    'Pas besoin d’abonnement hors de prix ici.',
    'Material 3 et zéro bannière pub, qui dit mieux ?',
    'Un APK léger qui humilie les applis lourdes.',
    'Toujours une longueur d’avance sur les pubs.',
    'Élégant, rapide… un peu comme moi.',
    'Mode sombre activé, charisme maximal.',
    'Tu voulais la meilleure appli ? La voilà.',
  ],
  mischievous: [
    'Hehe, essaie un peu de m’attraper !',
    '« Encore un épisode et au lit »… on y croit !',
    'Attrape-moi et lance-moi contre un bord !',
    'Tu crois pouvoir cliquer plus vite que moi ?',
    'Psst… le clic droit cache un secret sucré.',
    'Je parie que tu ne tiendras pas jusqu’au générique !',
    'Un petit saut par ici, une esquive par là…',
    'Chut, je prépare une petite pirouette.',
    'Tu as essayé de me secouer ? À tes risques !',
    'Un Kitsune rusé garde toujours un tour en réserve.',
  ],
  shy: [
    'H-hé… tu me fixes un peu trop là !',
    'Oh, merci de passer me dire bonjour…',
    'Doucement avec les caresses sur les oreilles !',
    'Je ne suis pas mignon… enfin, un peu ?',
    'Oups, tu m’as surpris en train de rêvasser !',
    'Merci pour la visite… ça me touche ♡',
    'Pas trop près, mes joues chauffent vite !',
    'C’est gentil de rester un moment avec moi.',
    'Chut… reste discret, j’apprécie le calme.',
    'Ton animé aussi te fait cet effet-là ?',
  ],
  wink: [
    'VF ou VOSTFR ? Toujours ultra net ;)',
    'Clique sur l’écran du phone pour tester !',
    'Astuce : double-clique sur moi pour un salto !',
    'Clic droit sur moi pour lancer un mochi !',
    'Alt+M active mes petits sons Kitsune ♪',
    'Hors ligne activé = zéro galère dans le train.',
    'Tu peux changer la palette dans « Plus » !',
    'Un geste simple, un lecteur sans pub ;)',
    'Regarde ma queue suivre chacun de tes clics !',
    'On dirait bien un connaisseur d’animés ici.',
  ],
  surprised: [
    'Oh ! Mais tu vas à toute vitesse !',
    'Doucement, j’ai failli perdre mes oreilles !',
    'Whoa ! Quelle réactivité de ninja !',
    'Oups ! Décollage immédiat !',
    'Hein ?! Tu m’as pris par surprise !',
    'Alerte Shunpo ! Trop rapide pour mes yeux !',
    'Attends-moi, je m’accroche au cadre !',
    'Hé ! Préviens avant de scroller aussi vite !',
    'Mes moustaches ont dressé d’un coup !',
    'Sursaut de renard accompli avec brio !',
  ],
  focused: [
    'Téléchargement hors ligne prêt en un clic.',
    'Android 7+, léger, propre et optimisé.',
    'Prêt même sans réseau 5G dans le métro.',
    'Qualité 1080p verrouillée et stable.',
    'Lecture directe, pas de pop-ups parasites.',
    'Zéro suivi inutile, juste ton visionnage.',
    'Organisation par statut pour ne rien perdre.',
    'Tri rapide, reprises exactes à la seconde près.',
    'Mode Wi-Fi uniquement disponible en un geste.',
    'Concentré sur l’essentiel : tes animés.',
  ],
  sleepy: [
    'Mode nuit activé… bon visionnage calme.',
    'Un dernier épisode doux avant de dormir ?',
    'Je somnole un peu… réveille-moi quand tu veux.',
    'Ambiance tardive, lumière tamisée… zzz',
    'Mes paupières pèsent comme après 12 épisodes.',
    'Douce pause Kitsune au calme…',
    'Pas d’inquiétude, je garde ta reprise au chaud.',
    'Chut… les génériques de fin bercent bien.',
    'Un petit mochi m’aiderait à me réveiller…',
    'Zzz… encore cinq minutes de repos…',
  ],
  dizzy: [
    'Ouh là… toute la page tourne…',
    'Trop de pirouettes en même temps…',
    'Laisse-moi deux secondes… @ @',
    'Les étoiles ne sont plus dans mes yeux, elles tournent !',
    'Arrête… je vois double tes animés…',
    'Mon équilibre Kitsune demande une pause !',
    'Tu m’as confondu avec une toupie Beyblade !',
    'Ouille… où est le haut de l’écran ?',
    'Pause respiratoire… tout recommence à se stabiliser.',
    'Promis, je ne fais plus cinq saltos d’affilée !',
  ],
};

export const ZONE_EMOTION_BONUSES: Partial<Record<`${MascotEmotion}:${MascotZone}`, readonly string[]>> = {
  'excited:install': [
    'Prêt pour ton tout premier épisode sur Android !',
    'APK installé, place au marathon sans pub !',
    'Trois étapes simples et tu lances ta série !',
  ],
  'sleepy:ocean': [
    'Au bord de l’eau, bercé par les vagues…',
    'Tout en bas de la page, calme absolu…',
    'Les vagues apaisent même un esprit Kitsune.',
  ],
};

export const ACTION_DIALOGUE: Record<MascotActionEvent, readonly string[]> = {
  'double-click': [
    'Pirouette Kitsune parfaite !',
    'Hop ! Salto avant, atterrissage propre !',
    'Mode turbo animé activé !',
    'À ton rythme, mais toujours avec style !',
    'Tu as vu cette rotation aérienne ?',
  ],
  petting: [
    'Mmh… les caresses derrière les oreilles, c’est divin !',
    'Encore un petit moment comme ça ? ♡',
    'Fidèle au poste dès que tu as besoin !',
    'Mes oreilles s’aplatissent de bonheur…',
    'Ronronnement Kitsune officiellement enclenché ♡',
  ],
  'drag-release': [
    'Youpi ! Atterrissage tout en souplesse.',
    'Me voilà bien installé par ici !',
    'Merci pour le vol panoramique !',
    'Position validée, vue imprenable sur la page.',
    'Parfait, je surveille ce coin-là maintenant !',
  ],
  'wall-bounce': [
    'Boing ! Rebond contre le bord réussi !',
    'Aïe ! Heureusement que j’ai des coussinets souples !',
    'Ricochet acrobatique sur le cadre !',
    'Tu m’as envoyé en orbite façon shōnen !',
    'Rebond amorti par ma queue touffue !',
  ],
  'rapid-poke': [
    'Hé ! Je ne suis pas un bouton pause !',
    'Doucement, tu vas me donner le tournis !',
    'Oups… la tête qui tourne à plein régime… @ @',
    'Cinq clics d’affilée, c’est du harcèlement de renard !',
    'Aïe aïe… les étoiles tournent autour de moi !',
  ],
  'treat-eat': [
    'Miam, un mochi sakura ! Trop bon ♡',
    'Merci pour cette friandise Kitsune !',
    'Énergie animée rechargée à 100 % !',
    'C’est officiel, tu es mon humain préféré ♡',
    'Encore meilleur entre deux épisodes !',
  ],
  'nap-wake': [
    'Oh ! Tu es revenu ! Je suis prêt !',
    'Hein ? Quoi ? Je ne dormais pas, je méditais !',
    'Me revoilà bien réveillé pour toi !',
    'Pardon ! J’ai fermé les yeux une demi-seconde !',
  ],
  'cta-escort': [
    'APK universel léger, prêt en 30 secondes !',
    'Gratuit, zéro pub et compatible Android 7+ !',
    'Un clic ici pour emporter tes animés partout !',
    'L’installation ne prend que trois gestes simples.',
    'C’est la porte d’entrée vers ton lecteur sans pub !',
  ],
  'search-assist': [
    'Je cherche ton animé avec toi !',
    'Tape un titre, je garde les yeux grands ouverts !',
    'Voyons quelle série se cache par ici…',
    'VF, VOSTFR ou shōnen… je scanne le catalogue !',
  ],
  'faq-tip': [
    'Bonne question ! Tout est transparent ici.',
    'Besoin d’un éclaircissement ? Je reste à côté !',
    'Tout est expliqué sans jargon inutile.',
    'Lis tranquille, je veille près de la réponse !',
  ],
  'theme-light': [
    'Tout doux et lumineux en mode clair !',
    'Ambiance papier éditorial adoptée !',
    'Soleil d’après-midi sur mon pelage ivoire !',
    'Parfait pour parcourir le catalogue en plein jour.',
  ],
  'theme-dark': [
    'Mode cinéma sombre activé !',
    'Parfait pour veiller tard devant un animé.',
    'Contraste feutré, zéro fatigue pour les yeux.',
    'Bienvenue dans mon élément nocturne !',
  ],
  'accent-change': [
    'Nouvelle couleur, toujours la même classe !',
    'Palette adoptée jusque dans mes oreilles !',
    'Carmin, Ardoise ou Ambre… tout me va bien.',
    'Assorti au téléphone jusqu’au bout de la queue !',
  ],
  'play-episode': [
    'Bon visionnage ! Zéro pub garantie !',
    'Pop-corn prêt ? L’épisode démarre !',
    'Installe-toi bien, je monte la garde !',
    'Lecture fluide sans coupure activée !',
    'On ne saute pas l’opening, promis ?',
  ],
  'favorite-added': [
    'Ajouté à ta bibliothèque personnelle !',
    'Noté ! On le garde bien au chaud ici.',
    'Un excellent titre de plus dans ta liste !',
    'Parfait, tu retrouveras chaque sortie facilement.',
  ],
  'tab-browse': [
    'On explore quelle pépite ce soir ?',
    'VF ou VOSTFR ? Filtre selon ton humeur !',
    'Beaucoup de pépites à découvrir par ici !',
    'Ouvre une fiche pour voir les épisodes hors ligne !',
    'Les filtres par genre sont ultra rapides.',
  ],
  'tab-updates': [
    'De nouveaux épisodes tout frais t’attendent !',
    'Les dernières sorties viennent d’arriver !',
    'Regarde ce qui vient de tomber aujourd’hui !',
    'Télécharge un épisode d’un geste pour le trajet !',
    'Toujours à jour, sans chercher sur dix sites.',
  ],
};

export const ANIME_DIALOGUE: Record<string, readonly AnimeReaction[]> = {
  'blue-box': [
    { emotion: 'shy', message: 'Ambiance romance et badminton au gymnase ♡' },
    { emotion: 'love', message: 'Blue Box en 1080p, le matin devient tout doux !' },
    { emotion: 'happy', message: 'Taiki et Chinatsu… épisode parfait pour se détendre.' },
    { emotion: 'starry', message: 'Les scènes de match sont aussi belles que la romance !' },
  ],
  bleach: [
    { emotion: 'starry', message: 'Bankai prêt ! Zéro pub pour couper le combat !' },
    { emotion: 'focused', message: 'Thousand-Year Blood War… quelle intensité visuelle !' },
    { emotion: 'excited', message: 'Reiatsu au maximum dans la Soul Society !' },
    { emotion: 'smug', message: 'Même Aizen n’avait pas prévu un lecteur aussi fluide.' },
  ],
  'ao-ashi': [
    { emotion: 'excited', message: 'Vision périphérique activée sur tout le terrain !' },
    { emotion: 'focused', message: 'Coup d’envoi ! Ashito ne lâche jamais une action.' },
    { emotion: 'happy', message: 'Un animé de foot tactique qui donne envie de courir !' },
    { emotion: 'starry', message: 'Lecture du jeu impeccable, même en déplacement hors ligne !' },
  ],
  'black-clover': [
    { emotion: 'excited', message: 'Ma magie Kitsune ? Ne jamais abandonner !' },
    { emotion: 'smug', message: 'Grimoire à cinq feuilles prêt pour le marathon !' },
    { emotion: 'happy', message: 'Le Taureau Noir au complet pour l’épisode du soir !' },
    { emotion: 'starry', message: 'Anti-magie contre les pubs : victoire totale !' },
  ],
  'tokyo-revengers': [
    { emotion: 'mischievous', message: 'Saut temporel réussi… bon visionnage !' },
    { emotion: 'focused', message: 'Le Toman veille ce soir dans le lecteur !' },
    { emotion: 'excited', message: 'Encore un rebondissement impossible à lâcher !' },
    { emotion: 'curious', message: 'Que va changer Takemichi dans cet arc ?' },
  ],
  'tougen-anki': [
    { emotion: 'focused', message: 'Le sang des Oni s’éveille en haute définition !' },
    { emotion: 'starry', message: 'VOSTFR nette et combats sombres à couper le souffle !' },
    { emotion: 'excited', message: 'Ambiance sombre idéale pour le thème noir !' },
    { emotion: 'smug', message: 'Aucune pub pour briser la tension de l’épisode.' },
  ],
  default: [
    { emotion: 'happy', message: 'Excellent choix ! On ouvre la fiche ensemble ?' },
    { emotion: 'excited', message: 'Lecture immédiate, zéro pub avant l’épisode !' },
    { emotion: 'curious', message: 'Tu préfères lancer en VF ou en VOSTFR ?' },
    { emotion: 'starry', message: 'Prêt pour une session bien fluide !' },
  ],
};

export const TIME_GREETING_POOL = {
  morning: [
    { emotion: 'happy' as MascotEmotion, message: 'Bonjour ! Un petit épisode au réveil ?' },
    { emotion: 'wink' as MascotEmotion, message: 'Café ou thé… et un animé bien fluide !' },
    { emotion: 'excited' as MascotEmotion, message: 'Matinée idéale pour lancer un téléchargement hors ligne !' },
  ],
  afternoon: [
    { emotion: 'happy' as MascotEmotion, message: 'Petite pause animé méritée cet après-midi !' },
    { emotion: 'wink' as MascotEmotion, message: 'Salut ! Le catalogue t’attend sans aucune pub.' },
    { emotion: 'curious' as MascotEmotion, message: 'On reprend la série en cours cet après-midi ?' },
  ],
  evening: [
    { emotion: 'excited' as MascotEmotion, message: 'Bonsoir ! C’est l’heure parfaite pour ta séance !' },
    { emotion: 'starry' as MascotEmotion, message: 'Soirée animé en 1080p sans coupure en vue !' },
    { emotion: 'love' as MascotEmotion, message: 'Bonne soirée avec moi sur NoVaY ♡' },
  ],
  lateNight: [
    { emotion: 'sleepy' as MascotEmotion, message: 'Session nocturne ? Encore un épisode et au lit !' },
    { emotion: 'mischievous' as MascotEmotion, message: 'Veillée d’otaku détectée… je ne te juge pas !' },
    { emotion: 'shy' as MascotEmotion, message: 'Chut… tout dort sauf nous et ton animé !' },
  ],
  returning: [
    { emotion: 'happy' as MascotEmotion, message: 'Content de te revoir par ici !' },
    { emotion: 'love' as MascotEmotion, message: 'Re-bonjour ! Mes oreilles t’avaient reconnu ♡' },
    { emotion: 'wink' as MascotEmotion, message: 'De retour pour continuer la série ?' },
  ],
} as const;

export const IDLE_WHISPER_POOL: Record<
  MascotZone | 'peeking',
  readonly ZoneWhisperEntry[]
> = {
  ...SECTION_DIALOGUE_BANKS,
  peeking: [
    { emotion: 'curious', message: 'J’aime bien me percher sur le coin du téléphone !' },
    { emotion: 'wink', message: 'Vue privilégiée sur ton catalogue depuis ici ;)' },
    { emotion: 'happy', message: 'On ouvre une fiche d’animé pour tester ?' },
    { emotion: 'mischievous', message: 'Tu me vois dépasser du cadre ? Coucou !' },
  ],
};

export function getAllUniqueNoaMessages(): string[] {
  const seen = new Set<string>();
  const add = (text: string) => {
    const clean = text.trim();
    if (clean) seen.add(clean);
  };

  Object.values(EMOTION_DIALOGUE).forEach((list) => list.forEach(add));
  Object.values(ZONE_EMOTION_BONUSES).forEach((list) => list?.forEach(add));
  Object.values(ACTION_DIALOGUE).forEach((list) => list.forEach(add));
  Object.values(ANIME_DIALOGUE).forEach((list) => list.forEach((item) => add(item.message)));
  Object.values(TIME_GREETING_POOL).forEach((list) => list.forEach((item) => add(item.message)));
  Object.values(IDLE_WHISPER_POOL).forEach((list) => list.forEach((item) => add(item.message)));

  return Array.from(seen);
}

export interface DialogueDeck {
  reaction: (emotion: MascotEmotion, zone: MascotZone) => string;
  section: (zone: MascotZone) => ZoneWhisperEntry;
  action: (action: MascotActionEvent) => string;
  anime: (animeId: string, action: 'open' | 'play') => AnimeReaction;
  greeting: (hour: number, visits: number) => { emotion: MascotEmotion; message: string };
  whisper: (ctx: {
    zone: MascotZone;
    isPeekingPhone: boolean;
    hour: number;
    activeEmotion: MascotEmotion;
  }) => { emotion: MascotEmotion; message: string };
}

/**
 * Stateful anti-repeat shuffle-bag selector so Noa exhausts an entire dialogue pool
 * before repeating lines, while guarding against consecutive duplicates across categories.
 */
export function createDialogueDeck(rng: () => number = Math.random): DialogueDeck {
  const decks = new Map<string, number[]>();
  const recent: string[] = [];
  const RECENT_MAX = 14;

  const drawIndex = (key: string, length: number, items: readonly string[]): number => {
    if (length <= 1) return 0;
    let queue = decks.get(key);
    if (!queue || queue.length === 0) {
      queue = Array.from({ length }, (_, idx) => idx);
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1)) % (i + 1);
        const tmp = queue[i]!;
        queue[i] = queue[j]!;
        queue[j] = tmp;
      }
      // Avoid starting a fresh deck with the exact most recently spoken message
      if (recent.length > 0 && items[queue[queue.length - 1]!] === recent[recent.length - 1]) {
        const swap = queue[0]!;
        queue[0] = queue[queue.length - 1]!;
        queue[queue.length - 1] = swap;
      }
      decks.set(key, queue);
    }

    // Prefer an entry not in recent history when possible
    let pickedPos = queue.length - 1;
    for (let i = queue.length - 1; i >= 0; i--) {
      if (!recent.includes(items[queue[i]!]!)) {
        pickedPos = i;
        break;
      }
    }
    const [chosenIdx] = queue.splice(pickedPos, 1);
    const chosenText = items[chosenIdx ?? 0]!;
    recent.push(chosenText);
    if (recent.length > RECENT_MAX) recent.shift();
    return chosenIdx ?? 0;
  };

  const pickString = (key: string, items: readonly string[]): string =>
    items[drawIndex(key, items.length, items)]!;

  return {
    reaction(emotion, zone) {
      const bonus = ZONE_EMOTION_BONUSES[`${emotion}:${zone}`];
      const base = EMOTION_DIALOGUE[emotion] ?? EMOTION_DIALOGUE.neutral;
      const pool = bonus ? [...bonus, ...base] : base;
      return pickString(`emotion:${emotion}:${zone}`, pool);
    },
    section(zone) {
      const pool = SECTION_DIALOGUE_BANKS[zone] ?? SECTION_DIALOGUE_BANKS.hero;
      const idx = drawIndex(
        `section:${zone}`,
        pool.length,
        pool.map((item) => item.message)
      );
      return pool[idx]!;
    },
    action(action) {
      const pool = ACTION_DIALOGUE[action] ?? EMOTION_DIALOGUE.neutral;
      return pickString(`action:${action}`, pool);
    },
    anime(animeId, action) {
      const pool = ANIME_DIALOGUE[animeId] ?? ANIME_DIALOGUE.default!;
      const idx = drawIndex(
        `anime:${animeId}`,
        pool.length,
        pool.map((item) => item.message)
      );
      const picked = pool[idx]!;
      return {
        emotion: action === 'play' && picked.emotion === 'curious' ? 'excited' : picked.emotion,
        message: picked.message,
      };
    },
    greeting(hour, visits) {
      if (hour >= 23 || hour < 5) {
        const pool = TIME_GREETING_POOL.lateNight;
        const idx = drawIndex('greeting:night', pool.length, pool.map((g) => g.message));
        return pool[idx]!;
      }
      if (visits >= 2 && rng() < 0.65) {
        const pool = TIME_GREETING_POOL.returning;
        const idx = drawIndex('greeting:returning', pool.length, pool.map((g) => g.message));
        return pool[idx]!;
      }
      const bucket =
        hour >= 5 && hour < 12
          ? 'morning'
          : hour >= 12 && hour < 18
          ? 'afternoon'
          : 'evening';
      const pool = TIME_GREETING_POOL[bucket];
      const idx = drawIndex(`greeting:${bucket}`, pool.length, pool.map((g) => g.message));
      return pool[idx]!;
    },
    whisper({ zone, isPeekingPhone, hour }) {
      const key = isPeekingPhone ? 'peeking' : zone;
      const pool = IDLE_WHISPER_POOL[key] ?? IDLE_WHISPER_POOL.hero;
      const nightPool = hour >= 23 || hour < 5 ? [...pool, ...TIME_GREETING_POOL.lateNight] : pool;
      const idx = drawIndex(
        `whisper:${key}`,
        nightPool.length,
        nightPool.map((item) => item.message)
      );
      return nightPool[idx]!;
    },
  };
}
