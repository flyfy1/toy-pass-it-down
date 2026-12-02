// Pass It Down: this toy's own interface text in five languages (toy-specific, not a shared file).
// clack_labels: the five notes from the left, '|'-separated (each fits a 40 px note: 3 CJK or 6 Latin at most).
// clack_next: the notes that replace the last one, in order; the last (AI) never falls.
// clack_slogan: the framed slogan on the wall, one line per '|'.
// The gag lines (spec section 5) use {a} to {e}, the five labels in force.

const en = {
  name_clack: "Pass It Down",
  desc_clack: "A Newton's cradle on an office desk with the org chart stuck on it: Boss, VP, Dir., Mgr, Me. Pull the boss back and let go. The three in the middle do not move; only Me flies out. After ten seconds of clacking, everyone sways together.",
  hint_clack: "Pull the boss out, let go",
  clack_count: "{c} clacks · {h} landed on {e}",
  clack_input: "Your five names, separated by commas",
  clack_labels: "Boss|VP|Dir.|Mgr|Me",
  clack_next: "New|Intern|Temp|AI",
  clack_slogan: "There is no I in TEAM",
  clack_g1: "{a} said one sentence. The three in the middle did not move.",
  clack_g2: "{a} and {b} pushed together. {d} flies with you.",
  clack_g3: "{c} gets it from both sides.",
  clack_g4: "Four flew. The only one left standing is {a}.",
  clack_g5: "You pushed back. {a} flew. {a} swings back.",
  clack_g6: "{x}: I only pass it on.",
  clack_g7: "Now everyone sways together. This is called team building.",
  clack_g8: "“{e}” has resigned.",
  clack_g9: "The position has been filled: {x}.",
  clack_g10: "The AI has not resigned. The AI does not resign.",
}

const zhCN: typeof en = {
  name_clack: "层层传导",
  desc_clack: "办公桌上的牛顿摆，五个钢球上贴着组织架构：老板、总监、经理、组长、我。把老板拉开，松手：中间三位纹丝不动，只有“我”飞出去。哒哒响十秒之后，大家一起晃。",
  hint_clack: "把老板拉开，松手",
  clack_count: "传导 {c} 次 · {e}接了 {h} 次",
  clack_input: "换成你们公司的五个人，逗号隔开",
  clack_labels: "老板|总监|经理|组长|我",
  clack_next: "新来的|实习生|外包|AI",
  clack_slogan: "今天工作不努力|明天努力找工作",
  clack_g1: "{a}说了一句话。中间三位纹丝不动。",
  clack_g2: "{a}和{b}一起发力。{d}陪你飞。",
  clack_g3: "{c}两头受气：先撞人，再被撞。",
  clack_g4: "四个一起飞了。站着没动的只有{a}。",
  clack_g5: "你顶了回去。{a}飞了。{a}会荡回来的。",
  clack_g6: "{x}：我只是转达。",
  clack_g7: "现在大家一起晃。这叫团建。",
  clack_g8: "「{e}」离职了。",
  clack_g9: "岗位已补上：{x}。",
  clack_g10: "AI 没有离职。AI 不会离职。",
}

const es: typeof en = {
  name_clack: "Presión en Cadena",
  desc_clack: "Un péndulo de Newton en una mesa de oficina con el organigrama pegado: Jefe, Dir., Ger., Líder, Yo. Tira del jefe y suelta. Los tres del medio no se mueven; solo sale volando Yo. Tras diez segundos de clacs, todos se balancean juntos.",
  hint_clack: "Tira del jefe hacia fuera y suelta",
  clack_count: "{c} clacs · {h} para {e}",
  clack_input: "Tus cinco nombres, separados por comas",
  clack_labels: "Jefe|Dir.|Ger.|Líder|Yo",
  clack_next: "Nuevo|Junior|Ext.|IA",
  clack_slogan: "En EQUIPO no hay YO",
  clack_g1: "{a} dijo una frase. Los tres del medio ni se inmutaron.",
  clack_g2: "{a} y {b} empujaron juntos. {d} vuela contigo.",
  clack_g3: "{c} recibe por los dos lados.",
  clack_g4: "Volaron cuatro. Solo {a} sigue en su sitio.",
  clack_g5: "Le devolviste el golpe. {a} salió volando. {a} vuelve.",
  clack_g6: "{x}: yo solo lo transmito.",
  clack_g7: "Ahora todos se balancean juntos. Esto es team building.",
  clack_g8: "«{e}» ha dimitido.",
  clack_g9: "Puesto cubierto: {x}.",
  clack_g10: "La IA no ha dimitido. La IA no dimite.",
}

const fr: typeof en = {
  name_clack: "Ça Redescend",
  desc_clack: "Un pendule de Newton sur un bureau, avec l’organigramme collé dessus : PDG, Dir., Resp., Chef, Moi. Tire le PDG et lâche. Les trois du milieu ne bougent pas ; seul Moi s’envole. Après dix secondes de clacs, tout le monde se balance ensemble.",
  hint_clack: "Tire le PDG vers l’extérieur, lâche",
  clack_count: "{c} clacs · {h} pour {e}",
  clack_input: "Tes cinq noms, séparés par des virgules",
  clack_labels: "PDG|Dir.|Resp.|Chef|Moi",
  clack_next: "Nouv.|Stag.|Presta|IA",
  clack_slogan: "Il n’y a pas de JE dans ÉQUIPE",
  clack_g1: "{a} a dit une phrase. Les trois du milieu n’ont pas bougé.",
  clack_g2: "{a} et {b} ont poussé ensemble. {d} s’envole avec toi.",
  clack_g3: "{c} prend des deux côtés.",
  clack_g4: "Quatre se sont envolés. Seul {a} est resté en place.",
  clack_g5: "Tu as renvoyé la balle. {a} s’envole. {a} va revenir.",
  clack_g6: "{x} : je ne fais que transmettre.",
  clack_g7: "Maintenant tout le monde se balance ensemble. Ça s’appelle du team building.",
  clack_g8: "« {e} » a démissionné.",
  clack_g9: "Le poste est pourvu : {x}.",
  clack_g10: "L’IA n’a pas démissionné. L’IA ne démissionne pas.",
}

const ja: typeof en = {
  name_clack: "玉つき",
  desc_clack: "オフィスの机の上のニュートンのゆりかご。五つの鉄球に組織図が貼ってあります：社長、部長、課長、係長、私。社長を引いて放すと、真ん中の三人は動かず、私だけが飛び出します。十秒カチカチ鳴ったあとは、みんな一緒に揺れます。",
  hint_clack: "社長を引いて、放す",
  clack_count: "伝達 {c} 回 · {e}が受けた {h} 回",
  clack_input: "あなたの会社の五人を、カンマ区切りで",
  clack_labels: "社長|部長|課長|係長|私",
  clack_next: "新人|研修生|派遣|AI",
  clack_slogan: "今日がんばらない人は|明日、職探しをがんばる",
  clack_g1: "{a}がひとこと言った。真ん中の三人は微動だにしない。",
  clack_g2: "{a}と{b}が一緒に押した。{d}もあなたと飛ぶ。",
  clack_g3: "{c}は両側から受ける。",
  clack_g4: "四人が飛んだ。動かなかったのは{a}だけ。",
  clack_g5: "押し返した。{a}が飛んだ。{a}は戻ってくる。",
  clack_g6: "{x}：伝えただけです。",
  clack_g7: "今はみんなで一緒に揺れている。これをチームビルディングという。",
  clack_g8: "「{e}」が退職しました。",
  clack_g9: "後任が決まりました：{x}。",
  clack_g10: "AIは退職していません。AIは退職しません。",
}

export default { en, 'zh-CN': zhCN, es, fr, ja } as const
