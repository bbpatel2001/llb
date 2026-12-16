import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/database';
import { Answer } from '../models/Answer';

dotenv.config();

const questionId = '6af1b720a6ec6a965d4bc99c';
const expandedText = `## Introduction

The law of torts protects private legal rights and provides a civil remedy when those rights are violated. A tort is a civil wrong, independent of contract, for which the usual remedy is an action for unliquidated damages. The central principle is ubi jus ibi remedium, meaning that where there is a legal right there is a remedy. This maxim does not mean that every loss or disappointment is actionable; the claimant must show infringement of a right recognised by law. Remedies for torts are broadly classified into judicial remedies and extra-judicial remedies. Judicial remedies are granted through the authority of a competent court, while extra-judicial remedies are limited forms of lawful self-help used without first obtaining a judicial order.

## I. Judicial remedies

Judicial remedies are obtained by bringing an appropriate proceeding before a competent court or tribunal. The claimant must establish the protected right, the defendant's wrongful act, causation and the legally recognised damage or infringement. The court then selects relief according to the nature of the wrong, the adequacy of other remedies, the conduct of the parties and the requirements of justice.

### 1. Damages

Damages are the principal remedy in tort. They are a monetary award intended, so far as money can do so, to place the claimant in the position that he or she would have occupied if the tort had not occurred. Damages are compensatory rather than a windfall. In assessing them, the court may consider the direct and natural consequences of the wrong, causation, remoteness, mitigation and the evidence produced by the claimant.

Nominal damages are awarded where a legal right has been violated but substantial pecuniary loss has not been proved. They are important because the law protects rights even when the financial consequence is small. In Ashby v White, the denial of a lawful voting right was treated as actionable although the claimant could not show substantial monetary loss. The case illustrates injuria sine damno: legal injury without proof of actual damage.

Compensatory or substantial damages may cover bodily injury, medical and rehabilitation expenses, property damage, loss of earnings, reduced earning capacity, pain and suffering, mental distress and loss of reputation, depending on the tort and the evidence. In a personal injury claim, the court may assess both past expenses and reasonably proved future consequences. In a property claim, the cost of repair, diminution in value or reasonable restoration may be relevant. The claimant must take reasonable steps to mitigate loss; avoidable loss will not normally be shifted to the defendant.

Aggravated damages may be awarded where the manner of the defendant's conduct increases the claimant's humiliation, mental suffering or distress. They remain compensatory in purpose, although the conduct of the defendant is relevant to the amount. Exemplary or punitive damages are exceptional. They may be considered where the conduct is oppressive, malicious, unconstitutional or calculated to make a profit exceeding the compensation payable. Their purpose is deterrence and punishment, not ordinary compensation. Contemptuous damages may be nominal or very small where the legal claim succeeds technically but the court considers the claimant's conduct or the claim morally weak.

### 2. Injunction

An injunction is an order directing a person to do a particular act or to refrain from doing it. It is especially useful where damages would not provide an adequate remedy, where the wrongful conduct is continuing, or where there is a real threat of repetition. An injunction may protect possession, property, privacy, reputation, easements and other legally protected interests, subject to the governing law and equitable principles.

A temporary or interim injunction operates during the pendency of proceedings and preserves the position until the court can decide the rights finally. A permanent or perpetual injunction is granted after final hearing and restrains the defendant on a continuing basis. A prohibitory injunction prevents an act, such as continuing a nuisance or trespass. A mandatory injunction requires a positive act, such as removing an obstruction, restoring access, returning possession or undoing an unlawful alteration. Because a mandatory order can require active steps, the court generally examines the facts and practicality of compliance carefully.

### 3. Specific restitution and restoration

Where money is not an adequate substitute, the court may order the return or restoration of specific property. This may include a particular document, movable article, vehicle, goods or other identifiable property wrongfully taken or detained. Restitution aims to restore the claimant's original position rather than merely calculate a monetary equivalent. In an appropriate case, the court may combine restitution with damages for loss suffered while the property was withheld.

### 4. Declaratory relief

A declaration is a formal statement by the court determining the legal position of the parties. It may clarify ownership, possession, an easement, a legal status or the unlawfulness of an act. Declaratory relief is valuable where the parties need certainty or where a formal determination will prevent continuing disputes. A declaration may be accompanied by damages, restitution or an injunction when the circumstances justify more than a statement of rights.

### 5. Other judicial relief

Depending on the facts and the applicable procedural law, a court may also grant delivery of specific goods, an order for possession, costs, interest or consequential directions. The availability of a remedy depends on jurisdiction and the legal character of the claim. The court does not award relief merely because the claimant feels aggrieved; the remedy must correspond to an established cause of action.

## II. Extra-judicial remedies

Extra-judicial remedies are limited forms of self-help recognised by law. They exist because an immediate wrong may occur when it is impractical to obtain a court order first. They are defensive and protective, not punitive. A person using self-help must act promptly, honestly and reasonably, and must use no more force or interference than is necessary in the circumstances.

### 1. Self-defence and defence of property

A person may defend the body against an immediate unlawful attack and may, within the limits of law, protect property against an immediate interference. The response must be proportionate to the danger reasonably apprehended. Self-defence cannot be used as a pretext for revenge after the danger has ended. Excessive force may make the person using it liable for assault, battery, trespass or other civil and criminal consequences. The precise scope of the defence is governed by the applicable law and the facts of each case.

### 2. Expulsion of a trespasser

A person in lawful possession may ask a trespasser to leave and may use reasonable means to remove the trespasser. The object is restoration of possession, not punishment. Unnecessary violence, traps or disproportionate force are not justified merely because the other person entered without permission. If immediate removal would create a serious breach of peace, the safer course may be to seek police assistance or a judicial order.

### 3. Peaceful re-entry on land

A person wrongfully dispossessed may, in limited circumstances, re-enter peacefully and recover possession. This right is subject to the law governing possession and cannot be exercised by violent or clandestine conduct that creates a breach of peace. Where title or possession is seriously disputed, judicial proceedings are generally the proper remedy. A claimant who uses force or exceeds the lawful limits may become a trespasser and may lose the protection of self-help.

### 4. Recapture of goods

An owner or person entitled to immediate possession may peacefully retake goods wrongfully taken or detained, provided that the recovery does not involve unreasonable force or a breach of public order. The right is strongest where the goods are clearly identifiable and the situation is immediate. If ownership is uncertain or the goods are in the possession of an innocent third party, a court order is ordinarily safer and more appropriate.

### 5. Abatement of nuisance

A person affected by a private nuisance may take reasonable steps to remove or reduce it. Examples include cutting branches that overhang the person's land or removing a physical obstruction, where the law permits and the action is carried out carefully. Notice should be given wherever circumstances make notice practicable. The person abating the nuisance must avoid unnecessary damage to the neighbour's property and should not use abatement as an opportunity to cause retaliation. If the nuisance is complex, continuing or disputed, an injunction is usually the proper remedy.

### 6. Distress damage feasant

Under the old common-law principle of distress damage feasant, an animal or movable thing that has entered land and caused damage could, within legal limits, be detained until compensation was made. Modern statutes may regulate, restrict or replace this remedy, so it cannot be applied mechanically. Any detention must be lawful, reasonable and connected with actual damage. The person exercising it must care for the detained property and must not demand an arbitrary penalty.

## III. Important safeguards and legal distinctions

The most important safeguard is proportionality. The remedy must correspond to the wrong and must not create a greater injury than the one being prevented. Necessity, immediacy, reasonable belief, peaceful conduct, notice where practicable and absence of retaliation are recurring requirements. A person who exceeds the limit of self-help may be liable for a fresh tort, even if the original complaint was genuine.

The maxim ubi jus ibi remedium must be read with the distinction between injuria sine damno and damnum sine injuria. Injuria sine damno means infringement of a legal right without measurable financial loss; Ashby v White is the classic illustration. Damnum sine injuria means loss without violation of a legal right. In Gloucester Grammar School, competition caused economic loss to an existing school, but the competing school did not thereby violate a legal right, and the loss was not actionable in tort. The law therefore protects legal rights, not every moral grievance or commercial disappointment.

Judicial remedies and extra-judicial remedies also differ in authority and enforcement. A judicial remedy follows pleadings, evidence, legal submissions and a reasoned order. It can be enforced through the ordinary process of the court and is suitable where facts are disputed, the injury is continuing or final determination is required. Extra-judicial action is immediate but uncertain; it remains subject to later judicial scrutiny. A person cannot avoid a statutory procedure, defeat due process or create a breach of peace by describing retaliation as self-help.

## IV. Examination approach

For a 25-mark answer, the response should define a tort, state ubi jus ibi remedium and clearly divide the discussion into judicial and extra-judicial remedies. Under judicial remedies, it should explain damages and their principal categories, injunctions, specific restitution and declaratory relief. Under extra-judicial remedies, it should discuss self-defence, defence of property, expulsion of a trespasser, peaceful re-entry, recapture of goods, abatement of nuisance and distress damage feasant. The answer should then state the limits of necessity, reasonableness and proportionality, distinguish injuria sine damno from damnum sine injuria, and support the analysis with Ashby v White and Gloucester Grammar School. Headings and a direct conclusion make the classification clear.

## Conclusion

The statement that tort remedies are judicial and extra-judicial is substantially correct. Judicial remedies provide authoritative and enforceable relief through damages, injunction, specific restitution and declaration. Extra-judicial remedies provide immediate protection through carefully limited self-help. The two categories are complementary, but they are not equal in authority. Self-help is justified only to protect a legal right from an immediate wrong and must be necessary, peaceful, reasonable and proportionate. Where the facts are disputed or complete and final relief is required, the claimant should approach the court. Thus, the controlling principles are legality, necessity, reasonableness, proportionality and respect for public order.\`;

`
const wordCount = expandedText.split(/\s+/).filter(Boolean).length;

async function main() {
  if (wordCount < 1600 || wordCount > 2200) throw new Error('Expanded answer is outside 1600-2200 words: ' + wordCount);
  await connectDB();
  try {
    const source = await Answer.findOne({ questionId, type: 'long', targetMarks: 25, language: 'en' }).sort({ verified: -1, wordCount: -1 });
    if (!source) throw new Error('Authoritative English 25-mark answer not found');
    const sourceVersion = (source.sourceVersion || 1) + 1;
    source.text = expandedText.replace(/\\`;\s*$/, '');
    source.wordCount = source.text.split(/\s+/).filter(Boolean).length;
    source.sourceVersion = sourceVersion;
    source.translationStatus = 'source';
    source.reviewStatus = 'approved';
    source.verified = true;
    source.generatedBy = 'manual';
    source.qualityScore = 10;
    source.reviewNotes = 'Expanded authoritative English master to ' + wordCount + ' words; translations must be regenerated from source version ' + sourceVersion + '.';
    await source.save();

    await Answer.updateMany(
      { questionId, type: 'long', targetMarks: 25, language: { $ne: 'en' }, sourceAnswerId: source._id },
      { $set: { translationStatus: 'outdated', reviewStatus: 'review_required', verified: false, sourceVersion } },
    );
    console.log(JSON.stringify({ answerId: String(source._id), sourceVersion, wordCount, status: 'updated' }, null, 2));
  } finally { await disconnectDB(); }
}

void main().catch((error) => { console.error(error); process.exitCode = 1; });
