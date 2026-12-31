# Review of the 91 emphasis-framing findings (December 2026)

This is the list for reviewing every published emphasis-framing finding on the editor desk. Each row links to one finding.
Before you start, a second check by two AI judges, who saw only the headlines, gave: **66** real, **15** not real, **10** split
(`validation/reference/emphasis-second-check.json`). The judges are not people; your review is the first human check.

## How to review

1. Open CM_Final_v2 and add a link's address (from `#/` on) to the page address. The desk opens on that finding.
   A finding you have already reviewed is not in the default "İncelenmedi" queue: a link to it opens the next open finding instead.
   To see or change an earlier verdict, switch the desk's filter to "İncelendi" or "Tümü" first.
2. Approve, correct or reject it. Review **all 91**, not only the doubtful ones, so the card's measured precision is not skewed.
3. When you are done, press **İncelemeleri indir** on the desk and hand the file over.

## What happens to your review

- **A rejection** removes the finding at once from the page you reviewed on. No rebuild is needed for that page.
- **The file** becomes labels with this command:
  ```
  python -m validation.feedback import <file> --results data/reference/biasguard.json --results data/reference/biasguard-media.json
  python -m validation.feedback status --pack 2026-11-14
  ```
  `status` writes the card's precision to `validation/reference/card_status.json`.
- **The gate** (`validation/reference/gates.json`) changes what is published only when `python -m biasguard.news apply` runs with
  `--card-status`; the documented rebuild does not pass it. If it is used, with all 91 reviewed: keeping 71 or more passes
  (a 95% lower bound of 0.701 against 0.70), 70 or fewer demotes the card, and keeping under half hides it.
  Reviewing only some findings skews this; for example, rejecting 13 out of 13 reviewed would hide the card.

Codes: A real emphasis framing · B different facts or moments · C a quoted speaker's wording · D same fact, only detail or tone differs · E cannot tell.
Each reason is the first judge's, plus the second judge's when they split.

## Both judges: not emphasis framing (13)

| Event | Desk link | Codes | Judge note |
|---|---|---|---|
| s10792 | `#/yonetim?t=bilissel&g=medya&k=s10792__emphasis-framing` | D/D | All report the fugitive suspect's capture; differences are martyrdom vocabulary and tone, not a different dimension. |
| s12964 | `#/yonetim?t=bilissel&g=medya&k=s12964__emphasis-framing` | D/D | All report the same minimum-payment change; differences are only extra detail such as the new rate or audience size. |
| s14856 | `#/yonetim?t=bilissel&g=medya&k=s14856__emphasis-framing` | D/D | Nearly all lines repeat the same minister-grants-permission fact; one adds only a significance tag. |
| s1661 | `#/yonetim?t=bilissel&g=medya&k=s1661__emphasis-framing` | D/D | All foreground the curfew order; added clauses on protest growth or emergency rule are detail-level differences. |
| s19259 | `#/yonetim?t=bilissel&g=medya&k=s19259__emphasis-framing` | D/D | Cited headlines nearly all pair Netanyahu's exit with Eisenkot's confidence vote; only order and loaded adjectives differ. |
| s19391 | `#/yonetim?t=bilissel&g=medya&k=s19391__emphasis-framing` | D/B | Cited headlines are near-identical red-notice reports; extra clauses add detail rather than a different angle. |
| s4462 | `#/yonetim?t=bilissel&g=medya&k=s4462__emphasis-framing` | D/D | All foreground Kane winning; the added record or runner-up is extra detail, not a different dimension. |
| s7054 | `#/yonetim?t=bilissel&g=medya&k=s7054__emphasis-framing` | D/D | All concern the acquittal; the outlier is a teaser that withholds the verdict rather than a different dimension. |
| s8005 | `#/yonetim?t=bilissel&g=medya&k=s8005__emphasis-framing` | D/D | Both report the mayor's resignation; one adds the stated reason, the other a dramatic label, with no distinct angle. |
| s8255 | `#/yonetim?t=bilissel&g=medya&k=s8255__emphasis-framing` | D/D | All report the same 247 km corridor plan; differences are sequencing remarks and detail level. |
| s8388 | `#/yonetim?t=bilissel&g=medya&k=s8388__emphasis-framing` | D/B | Both cover the leaked testimony; one highlights income, the other is a teaser on arrest grounds, no clear contrasting angle. |
| s8839 | `#/yonetim?t=bilissel&g=medya&k=s8839__emphasis-framing` | D/D | All report the indictment being accepted; one adds phone-call detail and another the elapsed years. |
| s9801 | `#/yonetim?t=bilissel&g=medya&k=s9801__emphasis-framing` | D/D | All report the same highway landing test; the added tags only restate the runway-free capability. |

## Judges split (8)

| Event | Desk link | Codes | Judge note |
|---|---|---|---|
| s15004 | `#/yonetim?t=bilissel&g=medya&k=s15004__emphasis-framing` | D/A | Both report the same autopsy and differ only in which medical finding leads, not in what dimension is foregrounded. / Same autopsy report foregrounds the thyroid cancer finding in one headline and the cardiovascular cause in another. |
| s17043 | `#/yonetim?t=bilissel&g=medya&k=s17043__emphasis-framing` | A/D | Same summons, framed as part of the owner's probe versus anchors of a trustee-seized channel. / Both report the anchors summoned; mentioning the trustee status is added detail rather than a different focus. |
| s19871 | `#/yonetim?t=bilissel&g=medya&k=s19871__emphasis-framing` | B/A | Lines track an evolving story: early casualty count, later news that the attacker died, and his age. / Same mosque shooting: some lead with the toll, another with an earlier threat, another with the attacker. |
| s5063 | `#/yonetim?t=bilissel&g=medya&k=s5063__emphasis-framing` | D/A | Both report the same resignation; one names the triggering meeting, the other labels it a crisis. / Same resignation: one foregrounds the meeting incident as cause, the other a crisis in club management. |
| s5071 | `#/yonetim?t=bilissel&g=medya&k=s5071__emphasis-framing` | A/D | Same planned visit; one foregrounds the nuclear and defence agenda, the other Seoul's invitation. / Both report the same planned visit; adding the agenda or the invitation is extra detail, not a different dimension. |
| s5081 | `#/yonetim?t=bilissel&g=medya&k=s5081__emphasis-framing` | A/B | Same acting appointment, one outlet foregrounding the predecessor's detention in the fund probe. / Cumhuriyet's difference rests on the predecessor's detention, a separate earlier fact, not a reframing of the appointment. |
| s5613 | `#/yonetim?t=bilissel&g=medya&k=s5613__emphasis-framing` | A/D | Same suspension; some headlines foreground the bribery arrest or the mayor's party, others only the ministry's action. / All report the same suspension; some only add the earlier bribery arrest or party label as background detail. |
| s7522 | `#/yonetim?t=bilissel&g=medya&k=s7522__emphasis-framing` | A/B | Same squad announcement, foregrounding a returning player versus Fenerbahce stars left out. / One headlines a returning player and the other dropped players, which are different facts from one squad list. |

## Both judges: real emphasis framing (54)

| Event | Desk link | Codes | Judge note |
|---|---|---|---|
| s11539 | `#/yonetim?t=bilissel&g=medya&k=s11539__emphasis-framing` | A/A | Same resignation; one headline leads with his stated motive of infighting, others with the expected move to AK Parti or a blow to CHP. |
| s11985 | `#/yonetim?t=bilissel&g=medya&k=s11985__emphasis-framing` | A/A | Same summons; some foreground the probe reaching AK Parti's leadership or the father's absence, others give a neutral procedural headline. |
| s12161 | `#/yonetim?t=bilissel&g=medya&k=s12161__emphasis-framing` | A/A | Same verdict; some lead with the political ban, others with prison terms or a co-defendant's acquittal. |
| s12478 | `#/yonetim?t=bilissel&g=medya&k=s12478__emphasis-framing` | A/A | Same delivery; one frames it as a national world first, the other ties the drone to the president's son-in-law. |
| s13724 | `#/yonetim?t=bilissel&g=medya&k=s13724__emphasis-framing` | A/A | Same reinstatement, foregrounding Trump's pressure, the share-price jump, or the forgotten spying scandal. |
| s14021 | `#/yonetim?t=bilissel&g=medya&k=s14021__emphasis-framing` | A/A | Same revaluation rate; some lead with the bare figure, others with what it means for citizens' taxes and fees. |
| s14232 | `#/yonetim?t=bilissel&g=medya&k=s14232__emphasis-framing` | A/A | Same release; one foregrounds her fainting in prison, another the brevity of a 19-day detention. |
| s14394 | `#/yonetim?t=bilissel&g=medya&k=s14394__emphasis-framing` | A/A | Same decree; most lead with the numbers of governors moved, while Birgün foregrounds the Muğla governor linked to the fund scandal and Akit Erdoğan's signature. |
| s14613 | `#/yonetim?t=bilissel&g=medya&k=s14613__emphasis-framing` | A/A | Same meeting; one foregrounds the peace process agenda, the other prison conditions. |
| s14820 | `#/yonetim?t=bilissel&g=medya&k=s14820__emphasis-framing` | A/A | Same file reaching parliament; most headlines are procedural while Akit foregrounds the deputy's alleged misconduct. |
| s15119 | `#/yonetim?t=bilissel&g=medya&k=s15119__emphasis-framing` | A/A | Same release, foregrounding the Palestinian-flag attack as context versus Erdogan's intervention. |
| s15201 | `#/yonetim?t=bilissel&g=medya&k=s15201__emphasis-framing` | A/A | Same verdict; some lead with the journalists' release, others with Sevinç's prison sentence and Balcı's acquittal. |
| s15782 | `#/yonetim?t=bilissel&g=medya&k=s15782__emphasis-framing` | A/A | Same deployment; one foregrounds the alliance going operational, the other whether Turkey will follow. |
| s1650 | `#/yonetim?t=bilissel&g=medya&k=s1650__emphasis-framing` | A/A | Same operation; one foregrounds the mayor's party and names, others the number of people detained. |
| s17027 | `#/yonetim?t=bilissel&g=medya&k=s17027__emphasis-framing` | A/A | Same detention; some frame it as a criminal probe of Mahiroğlu, others as an operation on a journalist returning from a press-freedom award. |
| s18338 | `#/yonetim?t=bilissel&g=medya&k=s18338__emphasis-framing` | A/A | Same mine blast, one foregrounding rescued workers, the other injured workers. |
| s19007 | `#/yonetim?t=bilissel&g=medya&k=s19007__emphasis-framing` | A/A | Same ruling; one stresses procedural rejection, another that Kılıçdaroğlu's leadership stays, another that a congress is now possible. |
| s19029 | `#/yonetim?t=bilissel&g=medya&k=s19029__emphasis-framing` | A/A | Same access bans, foregrounding the investigation itself versus the insult to the late minister's memory. |
| s19070 | `#/yonetim?t=bilissel&g=medya&k=s19070__emphasis-framing` | A/A | Same Fed hike; most lead with the decision or size, Akşam with Trump not getting what he wanted. |
| s19162 | `#/yonetim?t=bilissel&g=medya&k=s19162__emphasis-framing` | A/A | Same warning; headlines foreground the vulnerability itself, its hijacking consequence, or the national scan launched in response. |
| s19225 | `#/yonetim?t=bilissel&g=medya&k=s19225__emphasis-framing` | A/A | Same access ban, framed as censorship, as targeting fund-scam reporting, or as a prosecutor's action. |
| s19421 | `#/yonetim?t=bilissel&g=medya&k=s19421__emphasis-framing` | A/A | Same reinstatement; one frames it as the end of trustee rule, the other foregrounds the mayors' DEM affiliation. |
| s19446 | `#/yonetim?t=bilissel&g=medya&k=s19446__emphasis-framing` | A/A | Same detention; headlines foreground the kinship to Ekrem İmamoğlu, the licence violations, or an informant's testimony. |
| s19770 | `#/yonetim?t=bilissel&g=medya&k=s19770__emphasis-framing` | A/A | Same resignation; one plain, another foregrounds his closeness to the opposition leader. |
| s20197 | `#/yonetim?t=bilissel&g=medya&k=s20197__emphasis-framing` | A/A | Same trip; two report the G20 departure, one foregrounds an expected F-35 breakthrough. |
| s4217 | `#/yonetim?t=bilissel&g=medya&k=s4217__emphasis-framing` | A/A | Same election result; one frames it as a personal historic comeback, the other as a victory for the left. |
| s4256 | `#/yonetim?t=bilissel&g=medya&k=s4256__emphasis-framing` | A/A | Same bar election; one foregrounds the winner's coalition, the other the end of the predecessor's era. |
| s4257 | `#/yonetim?t=bilissel&g=medya&k=s4257__emphasis-framing` | A/A | Same result, foregrounding the Student List's win versus Vucic's defeat and his closeness to Israel. |
| s4296 | `#/yonetim?t=bilissel&g=medya&k=s4296__emphasis-framing` | A/A | Same dismissal; one foregrounds Azerbaijan's demand, the other the adviser's stance on the headscarf ban. |
| s4471 | `#/yonetim?t=bilissel&g=medya&k=s4471__emphasis-framing` | A/A | Same fatal accident; one frames it as a workplace killing on a utility site, the other as a road collapse. |
| s4473 | `#/yonetim?t=bilissel&g=medya&k=s4473__emphasis-framing` | A/A | Same suspension; most are neutral, while Akit and Star foreground the mayor's CHP affiliation and the bribery probe. |
| s4546 | `#/yonetim?t=bilissel&g=medya&k=s4546__emphasis-framing` | A/A | Same 68 detention orders, one foregrounding political timing before a party switch, another the tenders under scrutiny. |
| s4577 | `#/yonetim?t=bilissel&g=medya&k=s4577__emphasis-framing` | A/A | Same operation, foregrounding the detained mayor versus the detainee count and alleged zoning fraud. |
| s4727 | `#/yonetim?t=bilissel&g=medya&k=s4727__emphasis-framing` | A/A | Same arrests; headlines foreground the mayor's party, the bribery probe with arrest count, or her personal plea about her son. |
| s4770 | `#/yonetim?t=bilissel&g=medya&k=s4770__emphasis-framing` | A/A | Same 39 arrests, foregrounding the mayor's reaction, the senior officials involved, or the tender fraud respectively. |
| s5313 | `#/yonetim?t=bilissel&g=medya&k=s5313__emphasis-framing` | A/A | Same DEM decision, framed neutrally as members' new affiliation versus collapse of the alliance and risk to IBB control. |
| s5339 | `#/yonetim?t=bilissel&g=medya&k=s5339__emphasis-framing` | A/A | Same decision; one foregrounds the competition investigation, the other the protection it gives news sites. |
| s6755 | `#/yonetim?t=bilissel&g=medya&k=s6755__emphasis-framing` | A/A | Same election win, foregrounding the Democrats' Congress gain versus winning despite the Israel lobby. |
| s6935 | `#/yonetim?t=bilissel&g=medya&k=s6935__emphasis-framing` | A/A | Same parliamentary approval; Evrensel foregrounds war risk while Star calls it a historic step for a defence pact. |
| s6988 | `#/yonetim?t=bilissel&g=medya&k=s6988__emphasis-framing` | A/A | Same release, foregrounding the informant/repentance route versus the house-arrest condition. |
| s7034 | `#/yonetim?t=bilissel&g=medya&k=s7034__emphasis-framing` | A/A | Same autopsy report; some lead with heart disease as cause, TGRT with the poisoning suspicion being cleared. |
| s7247 | `#/yonetim?t=bilissel&g=medya&k=s7247__emphasis-framing` | A/A | Same forensic report; Cumhuriyet frames it within the Süleymancılar probe, Star as suspicion finally dispelled. |
| s7461 | `#/yonetim?t=bilissel&g=medya&k=s7461__emphasis-framing` | A/A | Same resignation; outlets foreground the bank collapse, public pressure, or the party withdrawing support. |
| s7526 | `#/yonetim?t=bilissel&g=medya&k=s7526__emphasis-framing` | A/A | Same mandate, foregrounding Herzog's choice of Eisenkot versus the end of Netanyahu. |
| s7664 | `#/yonetim?t=bilissel&g=medya&k=s7664__emphasis-framing` | A/A | Same verdict; one outlet leads with the prison sentence, the other with release under house arrest. |
| s8083 | `#/yonetim?t=bilissel&g=medya&k=s8083__emphasis-framing` | A/A | Same detention; one ties the suspect to Özel's accusations, another to the fund fraud, a third uses neutral market-probe wording. |
| s8607 | `#/yonetim?t=bilissel&g=medya&k=s8607__emphasis-framing` | A/A | Same file transfer; one stresses how grave the charges are, the other the procedural jurisdiction ruling. |
| s8755 | `#/yonetim?t=bilissel&g=medya&k=s8755__emphasis-framing` | A/A | Same House vote; one centres on Hegseth surviving, the other on Republicans as the actors who blocked it. |
| s8904 | `#/yonetim?t=bilissel&g=medya&k=s8904__emphasis-framing` | A/A | Same release; one foregrounds prior targeting by ruling-party trolls, the other the espionage investigation. |
| s9111 | `#/yonetim?t=bilissel&g=medya&k=s9111__emphasis-framing` | A/A | Same resignation; one outlet foregrounds the share price fall, others the affair or a morality scandal. |
| s9181 | `#/yonetim?t=bilissel&g=medya&k=s9181__emphasis-framing` | A/A | Same resignation; Sol frames it as fallout of an AKP fund feud, Takvim as a leadership change in banking regulation. |
| s9211 | `#/yonetim?t=bilissel&g=medya&k=s9211__emphasis-framing` | A/A | One headline foregrounds the war as cause of the higher forecast, the other its effect on pension and salary raises. |
| s9799 | `#/yonetim?t=bilissel&g=medya&k=s9799__emphasis-framing` | A/A | Same payout figure, framed as investors made whole by one outlet and as a scam by another. |
| s9849 | `#/yonetim?t=bilissel&g=medya&k=s9849__emphasis-framing` | A/A | Same bridge incident; outlets foreground the detention, an anti-Israel motive, or the traffic gridlock. |

## Added on 27 December 2026: events of 15–25 December (16)

These are on the site after its next refresh.

| Event | Desk link | Codes | Judge note |
|---|---|---|---|
| s23077 | `#/yonetim?t=bilissel&g=medya&k=s23077__emphasis-framing` | D/D | All report the same ministry personnel decrees; mentioning the dismissal, the number of posts or the president's signature only adds detail to one main claim. |
| s21222 | `#/yonetim?t=bilissel&g=medya&k=s21222__emphasis-framing` | D/D | All report the same bus overturning with injuries; Takvim's fog, the road location and casualty-first ordering merely add detail or change word order. |
| s23759 | `#/yonetim?t=bilissel&g=medya&k=s23759__emphasis-framing` | A/D | Same completed draw; Akit frames it as the big clubs learning their opponents, while Diken and Evrensel present the round's pairings as a whole. / The cited outlets all report the completed draw; Akit merely narrows the pairings to the big clubs' opponents, while the remaining differences are earlier stages. |
| s21387 | `#/yonetim?t=bilissel&g=medya&k=s21387__emphasis-framing` | A/D | Same detentions; Habertürk, Tele1 and TRT Haber tie them to the Kozinoğlu investigation, while Sözcü foregrounds the famous series and omits the case. / The cited outlets all report two actors detained; naming the series or the investigation is identifying detail, and the release headlines elsewhere are a later stage. |
| s23548 | `#/yonetim?t=bilissel&g=medya&k=s23548__emphasis-framing` | A/A | Same gazette publication; Takvim foregrounds living conditions and the inflation target in the rationale, while Evrensel stresses that the wage sits below the hunger line. |
| s22203 | `#/yonetim?t=bilissel&g=medya&k=s22203__emphasis-framing` | A/A | Same release ruling; Akit leads with months of detention ending at the first hearing, Cumhuriyet with the prosecutor's contrary request, Sol adds the money and blackmail allegations. |
| s22841 | `#/yonetim?t=bilissel&g=medya&k=s22841__emphasis-framing` | A/A | Same evening interim ruling; A Haber puts İmamoğlu's continued detention first, while Sabah, Sözcü and others present only Yanardağ's release. |
| s22980 | `#/yonetim?t=bilissel&g=medya&k=s22980__emphasis-framing` | A/A | Same start of the truce; Sabah leads with Trump's intervention as context, whereas Takvim highlights the three-stage timetable. |
| s23863 | `#/yonetim?t=bilissel&g=medya&k=s23863__emphasis-framing` | A/A | Same rule change; Diken and Diriliş foreground the scrapped mileage condition, Akşam the altered six-month condition, and Akit the new condition that remains. |
| s22157 | `#/yonetim?t=bilissel&g=medya&k=s22157__emphasis-framing` | A/A | Same wage announcement; A Haber stresses employer support and workers' monthly gain, while Evrensel stresses the shortfall against the hunger line. |
| s22767 | `#/yonetim?t=bilissel&g=medya&k=s22767__emphasis-framing` | A/A | Same General Assembly appointment; CNN Türk and Star foreground the first woman in the post, while Yeni Şafak foregrounds approval and Guterres's replacement. |
| s22195 | `#/yonetim?t=bilissel&g=medya&k=s22195__emphasis-framing` | A/A | Same verdict; Evrensel singles out the personal doctor's ten-year sentence, while DHA foregrounds six health workers being punished, each omitting the other's point. |
| s21260 | `#/yonetim?t=bilissel&g=medya&k=s21260__emphasis-framing` | A/A | Same resignation; Mynet leads with his earlier suspension from office, while Star leads with his move from CHP to Yeni Parti. |
| s23878 | `#/yonetim?t=bilissel&g=medya&k=s23878__emphasis-framing` | A/A | Same meeting; Karar and Milli Gazete foreground its striking private, one-on-one character, while Takvim foregrounds Etnospor and traditional sports as its purpose. |
| s21943 | `#/yonetim?t=bilissel&g=medya&k=s21943__emphasis-framing` | A/A | Same reopened investigation; Karar foregrounds recordings contradicting the lone-gunman account, Star the family's application, TGRT the expert reports, and Haberler the second-gunman claim. |
| s21251 | `#/yonetim?t=bilissel&g=medya&k=s21251__emphasis-framing` | A/A | Same 66-province operation; AA foregrounds the number of suspects caught, while Haber7 and Posta foreground the 77.2 billion lira money flow and omit arrests. |
