// Editorial narrative threads. Each stage is unlocked only by the continuous completed story prefix.
// A final null stage closes the thread without exposing the solution in the reading guide.
const threads={
  "montecristo": [
    [
      "lettera",
      [
        "capitolo-01-parte-02",
        "Perché il Pharaon ha fatto sosta all’isola d’Elba?"
      ],
      [
        "capitolo-07-parte-02",
        "A chi è destinata la lettera affidata a Edmond?"
      ],
      [
        "capitolo-07-parte-03",
        null
      ]
    ],
    [
      "arresto",
      [
        "capitolo-05-parte-02",
        "Edmond è stato arrestato durante il fidanzamento. Riuscirà a capire chi è responsabile della sua disgrazia?"
      ],
      [
        "capitolo-07-parte-03",
        "Edmond è stato interrogato, ma che cosa sa davvero della sua disgrazia?"
      ],
      [
        "capitolo-17-parte-03",
        null
      ]
    ],
    [
      "rumore",
      [
        "capitolo-15-parte-02",
        "Chi sta lavorando oltre la parete della cella?"
      ],
      [
        "capitolo-15-parte-04",
        "Edmond ha incontrato lo sconosciuto. Chi è e che cosa cerca?"
      ],
      [
        "capitolo-16-parte-01",
        null
      ]
    ],
    [
      "confidenza",
      [
        "capitolo-17-parte-04",
        "Quale importante confidenza vuole fare Faria a Edmond?"
      ],
      [
        "capitolo-18-parte-01",
        "Che cosa nasconde il documento parzialmente bruciato?"
      ],
      [
        "capitolo-18-parte-03",
        null
      ]
    ],
    [
      "tesoro",
      [
        "capitolo-18-parte-03",
        "Il tesoro di cui parla Faria esiste davvero?"
      ],
      [
        "capitolo-23-parte-02",
        "Edmond ha raggiunto l’isola: dove potrebbe trovarsi il tesoro?"
      ],
      [
        "capitolo-24-parte-04",
        null
      ]
    ],
    [
      "benefattore",
      [
        "capitolo-29-parte-05",
        "Chi si cela dietro il nome Sindbad il marinaio?"
      ],
      [
        "capitolo-49-parte-03",
        "La famiglia Morrel conserva ancora il ricordo del suo benefattore. Chi era?"
      ],
      [
        "capitolo-104-parte-03",
        null
      ]
    ]
  ],
  "pinocchio": [
    [
      "monete",
      [
        "capitolo-12",
        "Ci si può fidare della promessa di moltiplicare le monete d’oro?"
      ],
      [
        "capitolo-18",
        "Pinocchio ha seguito di nuovo i suoi compagni. Che ne sarà delle monete?"
      ],
      [
        "capitolo-19",
        null
      ]
    ],
    [
      "geppetto",
      [
        "capitolo-23",
        "Che cosa è accaduto a Geppetto durante il viaggio in mare?"
      ],
      [
        "capitolo-25",
        "Pinocchio ha ritrovato la Fata, ma dov’è Geppetto?"
      ],
      [
        "capitolo-35",
        null
      ]
    ]
  ],
  "giro-del-mondo": [
    [
      "scommessa",
      [
        "capitolo-03-micro-03",
        "Riuscirà Fogg a completare il giro del mondo in ottanta giorni?"
      ],
      [
        "capitolo-34-micro-02",
        "Il ritardo sembra decisivo: la scommessa è davvero perduta?"
      ],
      [
        "capitolo-36-micro-02",
        null
      ]
    ],
    [
      "furto",
      [
        "capitolo-05-micro-02",
        "I sospetti della polizia su Fogg sono fondati?"
      ],
      [
        "capitolo-19-micro-03",
        "Fix ha rivelato i suoi sospetti. Come si concluderà l’indagine?"
      ],
      [
        "capitolo-34-micro-02",
        null
      ]
    ],
    [
      "gambalesta",
      [
        "capitolo-20-micro-01",
        "Dove si trova Gambalesta, scomparso prima della partenza?"
      ],
      [
        "capitolo-22-micro-01",
        "Gambalesta è sul Carnatic: riuscirà a ritrovare i compagni?"
      ],
      [
        "capitolo-23-micro-03",
        null
      ]
    ]
  ],
  "jekyll-hyde": [
    [
      "porta",
      [
        "capitolo-01-micro-02",
        "Chi è l’uomo del racconto di Enfield e che cosa nasconde quella porta?"
      ],
      [
        "capitolo-02-micro-01",
        "Perché Hyde è il beneficiario del testamento di Jekyll?"
      ],
      [
        "capitolo-05-micro-01",
        "Che rapporto lega davvero Jekyll e Hyde?"
      ],
      [
        "capitolo-09-micro-03",
        null
      ]
    ],
    [
      "lanyon",
      [
        "capitolo-06-micro-02",
        "Che cosa contiene la busta lasciata da Lanyon?"
      ],
      [
        "capitolo-08-micro-05",
        "Utterson si prepara a leggere le dichiarazioni dei due medici."
      ],
      [
        "capitolo-09-micro-03",
        null
      ]
    ],
    [
      "studio",
      [
        "capitolo-08-micro-02",
        "Che cosa accade dietro la porta dello studio di Jekyll?"
      ],
      [
        "capitolo-08-micro-04",
        "Dove si trova Jekyll?"
      ],
      [
        "capitolo-09-micro-03",
        null
      ]
    ]
  ],
  "metamorfosi-ovidio": [
    [
      "io",
      [
        "ovidio-v3-libro-01-capitolo-09-p2",
        "Come potrà Io liberarsi dalla sorveglianza di Argo?"
      ],
      [
        "ovidio-v3-libro-01-capitolo-10-p1",
        "Argo non la sorveglia più: Io riavrà il suo aspetto umano?"
      ],
      [
        "ovidio-v3-libro-01-capitolo-11-p1",
        null
      ]
    ],
    [
      "fetonte",
      [
        "ovidio-v3-libro-01-capitolo-12-p1",
        "Fetonte riuscirà a ottenere una prova della propria origine?"
      ],
      [
        "ovidio-v3-libro-02-capitolo-01-p1",
        null
      ]
    ]
  ],
  "la-bella-estate": [
    [
      "amelia",
      [
        "capitolo-10-micro-02",
        "Che cosa significa per Amelia il gesto di tenerezza verso Ginia?"
      ],
      [
        "capitolo-12-micro-02",
        null
      ]
    ],
    [
      "guido",
      [
        "capitolo-10-micro-02",
        "Che cosa cerca Ginia nel rapporto con Guido?"
      ],
      [
        "capitolo-11-micro-02",
        "Ginia vorrebbe posare come Amelia, ma prova vergogna. Come cambierà il suo rapporto con lo studio?"
      ],
      [
        "capitolo-17-micro-01",
        null
      ]
    ]
  ],
  "anna-karenina": [
    [
      "levin",
      [
        "capitolo-13-parte-01",
        "Dopo il rifiuto di Kitty, potrà esserci ancora un futuro per lei e Levin?"
      ],
      [
        "capitolo-110-parte-01",
        "Kitty e Levin si sono ritrovati. Riusciranno a chiarirsi?"
      ],
      [
        "capitolo-114-parte-01",
        null
      ]
    ],
    [
      "confessione",
      [
        "capitolo-32-parte-01",
        "Anna racconterà al marito dell’incontro con Vronskij?"
      ],
      [
        "capitolo-57-parte-01",
        "Vronskij le chiede di uscire dalla menzogna. Come reagirà Anna?"
      ],
      [
        "capitolo-63-parte-01",
        null
      ]
    ]
  ],
  "delitto-e-castigo": [
    [
      "inchiesta",
      [
        "capitolo-19-micro-03",
        "Quanto sa davvero Porfirio di Rascolnicov?"
      ],
      [
        "capitolo-26-micro-01",
        "La confessione di Nicola ha interrotto l’interrogatorio. Che cosa pensa Porfirio?"
      ],
      [
        "capitolo-33-micro-06",
        null
      ]
    ],
    [
      "ascolto",
      [
        "capitolo-24-micro-08",
        "Chi sta ascoltando di nascosto la conversazione tra Rodia e Sonia?"
      ],
      [
        "capitolo-36-micro-04",
        null
      ]
    ],
    [
      "segreto",
      [
        "capitolo-10-micro-06",
        "Rascolnicov teme che il suo segreto sia stato scoperto. Riuscirà a custodirlo?"
      ],
      [
        "capitolo-33-micro-07",
        "Porfirio lo invita a confessare. Quale decisione prenderà Rodia?"
      ],
      [
        "capitolo-39-micro-06",
        null
      ]
    ]
  ]
};
export function openMysteries(bookId,prefix){
 const result=[];
 for(const [id,...stages] of threads[bookId]||[]){
  let question=null;
  for(const [unit,text] of stages){
   if(!prefix.allowedEpisodes.has(unit)&&!prefix.allowedChapters.has(unit))break;
   question=text;
  }
  if(question)result.push({id,question});
 }
 return result;
}
