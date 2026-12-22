"""Generatore di content/verbi.json. Per aggiungere un verbo: aggiungilo al dizionario V (e a LESSON con il modulo in cui compare), poi esegui lo script.
Motore di coniugazione.
Tempi: pres, imp, pc, fut, cond. Persone: je, tu, il, nous, vous, ils.
Ogni forma: {"s": soggetto, "f": forma canonica, "alt": [alternative accettate]}"""

VOW = tuple("aeiouyhéèêëâàîïôûœ")
ER_END = ["e", "es", "e", "ons", "ez", "ent"]
FUT_END = ["ai", "as", "a", "ons", "ez", "ont"]
IMP_END = ["ais", "ais", "ait", "ions", "iez", "aient"]
SUBJ = ["je", "tu", "il", "nous", "vous", "ils"]
REFL = ["me", "te", "se", "nous", "vous", "se"]
ETRE = ["suis", "es", "est", "sommes", "êtes", "sont"]
AVOIR = ["ai", "as", "a", "avons", "avez", "ont"]

# inf: (it, aux, pp, pres or None, fut_stem or None, extra)
V = {
 "appeler": ("chiamare", "avoir", "appelé", ["appelle","appelles","appelle","appelons","appelez","appellent"], "appeller"),
 "manger": ("mangiare", "avoir", "mangé", ["mange","manges","mange","mangeons","mangez","mangent"], None),
 "donner": ("dare", "avoir", "donné", None, None),
 "payer": ("pagare", "avoir", "payé", ["paie","paies","paie","payons","payez","paient"], "paier"),
 "acheter": ("comprare", "avoir", "acheté", ["achète","achètes","achète","achetons","achetez","achètent"], "achèter"),
 "travailler": ("lavorare", "avoir", "travaillé", None, None),
 "cuisiner": ("cucinare", "avoir", "cuisiné", None, None),
 "s'habiller": ("vestirsi", "être", "habillé", None, None),
 "se réveiller": ("svegliarsi", "être", "réveillé", None, None),
 "se coucher": ("andare a letto, coricarsi", "être", "couché", None, None),
 "se lever": ("alzarsi", "être", "levé", ["lève","lèves","lève","levons","levez","lèvent"], "lèver"),
 "s'amuser": ("divertirsi", "être", "amusé", None, None),
 "s'ennuyer": ("annoiarsi", "être", "ennuyé", ["ennuie","ennuies","ennuie","ennuyons","ennuyez","ennuient"], "ennuier"),
 "se cacher": ("nascondersi", "être", "caché", None, None),
 "regarder": ("guardare", "avoir", "regardé", None, None),
 "jouer": ("giocare", "avoir", "joué", None, None),
 "étudier": ("studiare", "avoir", "étudié", None, None),
 "parler": ("parlare", "avoir", "parlé", None, None),
 "préparer": ("preparare", "avoir", "préparé", None, None),
 "danser": ("ballare", "avoir", "dansé", None, None),
 "chanter": ("cantare", "avoir", "chanté", None, None),
 "pleurer": ("piangere", "avoir", "pleuré", None, None),
 "aimer": ("amare, piacere", "avoir", "aimé", None, None),
 "habiter": ("abitare", "avoir", "habité", None, None),
 "envoyer": ("inviare, mandare", "avoir", "envoyé", ["envoie","envoies","envoie","envoyons","envoyez","envoient"], "enverr"),
 "finir": ("finire", "avoir", "fini", ["finis","finis","finit","finissons","finissez","finissent"], None),
 "choisir": ("scegliere", "avoir", "choisi", ["choisis","choisis","choisit","choisissons","choisissez","choisissent"], None),
 "vendre": ("vendere", "avoir", "vendu", ["vends","vends","vend","vendons","vendez","vendent"], None),
 "attendre": ("aspettare", "avoir", "attendu", ["attends","attends","attend","attendons","attendez","attendent"], None),
 "arriver": ("arrivare", "être", "arrivé", None, None),
 "rester": ("restare", "être", "resté", None, None),
 "tomber": ("cadere", "être", "tombé", None, None),
 "rentrer": ("rientrare, tornare a casa", "être", "rentré", None, None),
 "monter": ("salire", "être", "monté", None, None),
 "descendre": ("scendere", "être", "descendu", ["descends","descends","descend","descendons","descendez","descendent"], None),
 "partir": ("partire", "être", "parti", ["pars","pars","part","partons","partez","partent"], None),
 "sortir": ("uscire", "être", "sorti", ["sors","sors","sort","sortons","sortez","sortent"], None),
 "venir": ("venire", "être", "venu", ["viens","viens","vient","venons","venez","viennent"], "viendr"),
 "aller": ("andare", "être", "allé", ["vais","vas","va","allons","allez","vont"], "ir"),
 "naître": ("nascere", "être", "né", ["nais","nais","naît","naissons","naissez","naissent"], None),
 "mourir": ("morire", "être", "mort", ["meurs","meurs","meurt","mourons","mourez","meurent"], "mourr"),
 "être": ("essere", "avoir", "été", ["suis","es","est","sommes","êtes","sont"], "ser"),
 "avoir": ("avere", "avoir", "eu", ["ai","as","a","avons","avez","ont"], "aur"),
 "faire": ("fare", "avoir", "fait", ["fais","fais","fait","faisons","faites","font"], "fer"),
 "prendre": ("prendere", "avoir", "pris", ["prends","prends","prend","prenons","prenez","prennent"], None),
 "comprendre": ("capire", "avoir", "compris", ["comprends","comprends","comprend","comprenons","comprenez","comprennent"], None),
 "mettre": ("mettere", "avoir", "mis", ["mets","mets","met","mettons","mettez","mettent"], None),
 "dire": ("dire", "avoir", "dit", ["dis","dis","dit","disons","dites","disent"], None),
 "voir": ("vedere", "avoir", "vu", ["vois","vois","voit","voyons","voyez","voient"], "verr"),
 "lire": ("leggere", "avoir", "lu", ["lis","lis","lit","lisons","lisez","lisent"], None),
 "écrire": ("scrivere", "avoir", "écrit", ["écris","écris","écrit","écrivons","écrivez","écrivent"], None),
 "conduire": ("guidare", "avoir", "conduit", ["conduis","conduis","conduit","conduisons","conduisez","conduisent"], None),
 "pouvoir": ("potere", "avoir", "pu", ["peux","peux","peut","pouvons","pouvez","peuvent"], "pourr"),
 "vouloir": ("volere", "avoir", "voulu", ["veux","veux","veut","voulons","voulez","veulent"], "voudr"),
 "devoir": ("dovere", "avoir", "dû", ["dois","dois","doit","devons","devez","doivent"], "devr"),
 "savoir": ("sapere", "avoir", "su", ["sais","sais","sait","savons","savez","savent"], "saur"),
 "recevoir": ("ricevere", "avoir", "reçu", ["reçois","reçois","reçoit","recevons","recevez","reçoivent"], "recevr"),
 "tenir": ("tenere", "avoir", "tenu", ["tiens","tiens","tient","tenons","tenez","tiennent"], "tiendr"),
 "boire": ("bere", "avoir", "bu", ["bois","bois","boit","buvons","buvez","boivent"], None),
 "connaître": ("conoscere", "avoir", "connu", ["connais","connais","connaît","connaissons","connaissez","connaissent"], None),
 "vivre": ("vivere", "avoir", "vécu", ["vis","vis","vit","vivons","vivez","vivent"], None),
 "ouvrir": ("aprire", "avoir", "ouvert", ["ouvre","ouvres","ouvre","ouvrons","ouvrez","ouvrent"], None),
 "rire": ("ridere", "avoir", "ri", ["ris","ris","rit","rions","riez","rient"], None),
 "voler": ("rubare", "avoir", "volé", None, None),
 "cambrioler": ("svaligiare", "avoir", "cambriolé", None, None),
 "dérober": ("sottrarre, rubare", "avoir", "dérobé", None, None),
 "commettre": ("commettere", "avoir", "commis", ["commets","commets","commet","commettons","commettez","commettent"], None),
 "subir": ("subire", "avoir", "subi", ["subis","subis","subit","subissons","subissez","subissent"], None),
 "freiner": ("frenare", "avoir", "freiné", None, None),
 "accélérer": ("accelerare", "avoir", "accéléré", ["accélère","accélères","accélère","accélérons","accélérez","accélèrent"], None),
 "dépasser": ("sorpassare, superare", "avoir", "dépassé", None, None),
 "démarrer": ("mettere in moto, partire", "avoir", "démarré", None, None),
 "stationner": ("sostare, parcheggiare", "avoir", "stationné", None, None),

 "sentir": ("sentire (odore), avere odore", "avoir", "senti", ["sens","sens","sent","sentons","sentez","sentent"], None),
 "entendre": ("sentire, udire", "avoir", "entendu", ["entends","entends","entend","entendons","entendez","entendent"], None),
 "écouter": ("ascoltare", "avoir", "écouté", None, None),
 "protéger": ("proteggere", "avoir", "protégé", ["protège","protèges","protège","protégeons","protégez","protègent"], None),
 "défendre": ("difendere; vietare", "avoir", "défendu", ["défends","défends","défend","défendons","défendez","défendent"], None),
 "interdire": ("vietare", "avoir", "interdit", ["interdis","interdis","interdit","interdisons","interdisez","interdisent"], None),
 "fuir": ("fuggire", "avoir", "fui", ["fuis","fuis","fuit","fuyons","fuyez","fuient"], None),
 "déranger": ("disturbare", "avoir", "dérangé", ["dérange","déranges","dérange","dérangeons","dérangez","dérangent"], None),
 "témoigner": ("testimoniare", "avoir", "témoigné", None, None),
 "se dépêcher": ("sbrigarsi", "être", "dépêché", None, None),
 "se débrouiller": ("cavarsela", "être", "débrouillé", None, None),

 "deviner": ("indovinare", "avoir", "deviné", None, None),
 "rendre": ("restituire, rendere", "avoir", "rendu", ["rends","rends","rend","rendons","rendez","rendent"], None),
 "consommer": ("consumare", "avoir", "consommé", None, None),
 "gaspiller": ("sprecare", "avoir", "gaspillé", None, None),
 "réduire": ("ridurre", "avoir", "réduit", ["réduis","réduis","réduit","réduisons","réduisez","réduisent"], None),
 "jeter": ("buttare, gettare", "avoir", "jeté", ["jette","jettes","jette","jetons","jetez","jettent"], "jetter"),
 "nourrir": ("nutrire", "avoir", "nourri", ["nourris","nourris","nourrit","nourrissons","nourrissez","nourrissent"], None),
}

# lezione in cui il verbo compare (per l'ordine di introduzione)
LESSON = {v: "L0" for v in ["appeler","manger","donner","payer","acheter","travailler","cuisiner","s'habiller","se réveiller","se coucher","regarder","jouer","étudier","parler","préparer","se lever","s'amuser","aimer","habiter"]}
LESSON.update({v: "L1" for v in ["danser","chanter","finir","vendre","arriver","rester","tomber","rentrer","monter","descendre","partir","sortir","venir","aller","naître","mourir","être","avoir","faire","prendre","mettre","dire","voir","lire","écrire","conduire","ouvrir","rire","vivre","boire","connaître"]})
LESSON.update({v: "L2" for v in ["pleurer","s'ennuyer","se cacher"]})
LESSON.update({v: "L3" for v in ["envoyer","recevoir","tenir","comprendre","attendre","choisir"]})
LESSON.update({v: "L9" for v in ["pouvoir","vouloir","devoir","savoir"]})
LESSON.update({v: "L8" for v in ["sentir","entendre","écouter"]})
LESSON.update({v: "L11" for v in ["protéger","défendre","interdire","fuir","déranger","témoigner","se dépêcher","se débrouiller"]})
LESSON.update({v: "B1L2" for v in ["voler","cambrioler","dérober","commettre","subir","freiner","accélérer","dépasser","démarrer","stationner"]})
LESSON.update({v: "B1L3" for v in ["deviner","rendre"]})
LESSON.update({v: "B1L4" for v in ["consommer","gaspiller","réduire","jeter"]})
LESSON.update({v: "SP" for v in ["nourrir"]})

# tempi da allenare per lezione (insegnati nelle lezioni)
TENSES = {"pres": "presente", "imp": "imparfait", "pc": "passé composé", "fut": "futur simple", "cond": "conditionnel"}


def elide_subj(form):
    return "j'" if form.startswith(VOW) else "je"


def refl_pron(i, form):
    p = REFL[i]
    if i in (0, 1, 2, 5) and form.startswith(VOW):
        return p[0] + "'"
    return p + " "


def join(p, f):
    return p + f if p.endswith("'") else p + f


def conj(inf):
    it, aux, pp, pres, fst = V[inf]
    refl = inf.startswith("se ") or inf.startswith("s'")
    base = inf[3:] if inf.startswith("se ") else inf[2:] if inf.startswith("s'") else inf
    if pres is None:
        st = base[:-2]
        pres = [st + e for e in ER_END]
    # imparfait
    nous = pres[3]
    ist = "ét" if base == "être" else nous[:-3]
    imp = []
    for e in IMP_END:
        s = ist
        if s.endswith("ge") and e.startswith("i"):
            s = s[:-1]
        imp.append(s + e)
    # futur
    if fst is None:
        fst = base[:-1] if base.endswith("re") else base
    fut = [fst + e for e in FUT_END]
    cond = [fst + e for e in IMP_END]
    out = {}
    alts = {}
    if base == "payer":
        alts["pres"] = {0: ["paye"], 1: ["payes"], 2: ["paye"], 5: ["payent"]}
        alts["fut"] = {i: ["payer" + e] for i, e in enumerate(FUT_END)}
        alts["cond"] = {i: ["payer" + e] for i, e in enumerate(IMP_END)}
    for t, forms in (("pres", pres), ("imp", imp), ("fut", fut), ("cond", cond)):
        row = []
        for i, f in enumerate(forms):
            al = alts.get(t, {}).get(i, [])
            if refl:
                full = join(refl_pron(i, f), f)
                a2 = [join(refl_pron(i, x), x) for x in al]
                subj = "je" if i == 0 else SUBJ[i]
            else:
                full = f
                a2 = al
                subj = elide_subj(f) if i == 0 else SUBJ[i]
            row.append({"s": subj, "f": full, "alt": a2})
        out[t] = row
    # passé composé
    row = []
    a = "être" if (refl or aux == "être") else "avoir"
    for i in range(6):
        if a == "avoir":
            f = AVOIR[i] + " " + pp
            alt = []
            subj = "j'" if i == 0 else SUBJ[i]
        else:
            ax = ETRE[i]
            if refl:
                pr = REFL[i]
                axf = (pr[0] + "'" + ax) if (ax.startswith(VOW) and i in (1, 2, 5)) else (pr + " " + ax)
            else:
                axf = ax
            if i < 3:
                forms = [pp, pp + "e"]
            elif i == 4:
                forms = [pp + "s", pp + "es", pp, pp + "e"]
            else:
                forms = [pp + "s", pp + "es"]
            f = axf + " " + forms[0]
            alt = [axf + " " + x for x in forms[1:]]
            subj = "je" if i == 0 else SUBJ[i]
        row.append({"s": subj, "f": f, "alt": alt})
    out["pc"] = row
    return {"it": it, "aux": a, "pp": pp, "lesson": LESSON.get(inf, "L1"), "t": out}


def all_verbs():
    return {inf: conj(inf) for inf in V}



TEORIA = {"pres": "presente-er", "imp": "imparfait", "pc": "passe-compose", "fut": "futur-simple", "cond": "condizionale"}
NOMI = {"pres": "presente", "imp": "imparfait", "pc": "passé composé", "fut": "futur simple", "cond": "conditionnel"}

if __name__ == "__main__":
    # Uso: python3 tools/genera_verbi.py            -> riscrive content/verbi.json
    #      python3 tools/genera_verbi.py prova VERBO -> stampa le forme per controllarle
    import sys, json, os
    if len(sys.argv) > 2 and sys.argv[1] == "prova":
        for v in sys.argv[2:]:
            c = conj(v)
            print("==", v, c["aux"])
            for t, row in c["t"].items():
                print(" ", t.ljust(5), " | ".join((r["s"] if r["s"].endswith("'") else r["s"] + " ") + r["f"] for r in row))
        sys.exit()
    out = os.path.join(os.path.dirname(__file__), "..", "content", "verbi.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"tempi": {k: {"nome": NOMI[k], "teoria": TEORIA[k]} for k in NOMI},
                   "persone": ["je", "tu", "il / elle / on", "nous", "vous", "ils / elles"],
                   "verbi": all_verbs()}, f, ensure_ascii=False)
    print("Scritto", out, "-", len(V), "verbi")
