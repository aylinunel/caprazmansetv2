"""Turkish term lists for the lab. Version 1, written by hand from the measured corpus; every list is a hypothesis
for reviewers to edit, not a finding. Patterns run on tr_lower() text. A term here only flags a headline: what it means
is read from the within-event comparison, never from one headline."""

LEXICON_VERSION = "1"

# 2. Agency and evidentiality: who acted, and who says so.
DEATH = {
    "agentless": r"hayatını kaybett|yaşamını yitirdi|can verdi|\böldü\b|ölü bulundu|cansız bedeni",
    "agent_named": r"öldürüldü|katledildi|\bvuruldu|bıçaklandı|boğazlandı|kurşunlandı|\böldürdü|katletti",
    "sacred": r"\bşehit|hakkın rahmetine|vefat|ebediyete|son yolculuğ",
}
EVIDENTIAL = r"iddia|öne sürül|ileri sürül|öğrenildi|bildirildi|belirtildi|\bgöre\b|\w+(?:mış|miş|muş|müş)\s*$"

# 5. Whose deaths are mourned: victim group and the frame put on the death.
VICTIM = {
    "worker": r"\bişçi|iş yerinde|maden|inşaatta|şantiyede",
    "woman": r"\bkadın|\beşini|\bkarısını|\bnişanlısını|\bsevgilisini|eski eşini",
    "migrant": r"göçmen|sığınmacı|mülteci|\bsuriyeli|\bafgan",
    "child": r"\bçocuk|\bbebek|\bminik|\bkız çocuğu|\böğrenci",
    "soldier_police": r"\basker|\bpolis|mehmetçik|uzman çavuş|astsubay|jandarma",
}
FRAME = {
    "excuse": r"cinnet|kıskançlık|aile faciası|tartıştığı|namus|ağır tahrik|sinir krizi",
    "harm_named": r"iş cinayeti|kadın cinayeti|katledildi|vahşet|cinayet",
    "accident": r"iş kazası|\bkaza|talihsiz|feci şekilde",
}

# 4. Groups named in a headline, and cues that cast a group as a threat. TurkishHateMap (CC BY-SA, 12 target groups)
# is the next step: a classifier trained there replaces THREAT once it passes a headline-level check.
GROUP = {
    "migrants": r"göçmen|sığınmacı|mülteci|\bsuriyeli|\bafgan",
    "kurds": r"\bkürt",
    "alevis": r"\balevi",
    "non_muslim_minorities": r"\bermeni|\brum\b|\brumlar|\byahudi|\bsüryani",
    "lgbt": r"lgbt|eşcinsel|\btrans\b|onur yürüyüşü",
}
THREAT = r"istila|\bakın|kaçak|sızma|sızdı|tehdit|işgal|provokatör|sapkın|dayatma|nüfus mühendisliği|bomba gibi"

# 8. Deference: whether an outlet puts a title ("Cumhurbaşkanı", "Genel Başkanı", "İBB Başkanı") right before a power
# holder's name. A former title ("eski İBB Başkanı") counts as a title.
TITLE = r"(?:cumhurbaşkanı(?:mız)?|başkanı|başkan|lideri|bakanı) (?:\S+ ){0,2}"
ACTORS = {
    "erdogan": r"erdoğan",
    "ozel": r"özgür özel",
    "imamoglu": r"imamoğlu",
    "bahceli": r"bahçeli",
    "yavas": r"mansur yavaş",
}

# 6. Kurmanji: letters Turkish lacks (ê î û) together with Kurmanji function words.
KURMANJI = r"(?=.*[êîû])(?=.*\b(?:û|ji|di|ku|bi|li|ên|yên|hat|dike|dibe|ya|yê)\b)"

# 3. A short quoted span is the outlet's own voice unless a speaker or a speech word marks it as reported.
QUOTED = r"(?:^|[\s(,])['‘\"“]([^'‘’\"“”]{1,40})['’\"”](?=[\s).,;!?]|$)"
SPEECH = r"\b(?:dedi|diyerek|diye|dedi ki|iddia|sözleri|çağrısı|tepkisi|açıklaması|mesajı|vurgusu|yanıtı|cevabı|sorusu|uyarısı)"

# 6. The same tags in Kurmanji (v1, small: AA's own Kurdish wording), and words left out of headline matching because
# they are the tag words themselves (a pair must not match just because both sides say "killed").
KU_DEATH = {
    "agentless": r"jiyana xwe ji dest da|canê xwe da|\bmirin\b|\bmir[îi]\b",
    "agent_named": r"\bkuşt|\bqetil",
    "sacred": r"şehî?d",
}
KU_EVIDENTIAL = r"\bîdia|\biddî|\bli gorî\b|\bhat (?:gotin|ragihandin)"
KU_TAGWORD = r"kuş|qetil|jiyan|^mir|şehî|^îdi|iddî|ragih|gotin|^hat|^dest|^canê|^xwe$"
TR_TAGWORD = r"kayb|yitir|öldü|ölü|katled|şehit|vuruld|bıçak|iddia|sürül|öğren|bildir|belirt|göre|hayat|yaşam|^can$"
