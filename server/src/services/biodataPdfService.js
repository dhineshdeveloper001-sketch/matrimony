import PDFDocument from 'pdfkit';
import { calculateAge } from '../utils/age.js';

const LABELS = {
  en: {
    title: 'CHRISTIAN MATRIMONIAL BIODATA',
    subtitle: 'Grace Christian Matrimony • Faith, Family & Fellowship',
    personal: 'Personal Information',
    educationCareer: 'Education & Career',
    spiritual: 'Spiritual & Church Background',
    family: 'Family Details',
    preferences: 'Partner Preferences',
    baptismNote: 'Baptism Details (Included with Member Consent)',
    footer: 'Generated via Grace Christian Matrimony • Strictly for Matrimonial Consideration',
  },
  ta: {
    title: 'CHRISTIAN MATRIMONIAL BIODATA (தமிழ் / English)',
    subtitle: 'கிறிஸ்தவ திருமண தகவல் • Grace Christian Matrimony',
    personal: 'Personal / தனிப்பட்ட விவரங்கள்',
    educationCareer: 'Education & Career / கல்வி மற்றும் தொழில்',
    spiritual: 'Spiritual & Church / ஆவிக்குரிய மற்றும் சபை விவரங்கள்',
    family: 'Family Details / குடும்ப விவரங்கள்',
    preferences: 'Partner Preferences / துணை விருப்பங்கள்',
    baptismNote: 'Baptism Details / ஞானஸ்நான விவரங்கள் (உறுப்பினர் சம்மதத்துடன்)',
    footer: 'Grace Christian Matrimony • திருமண பரிசீலனைக்காக மட்டுமே',
  },
};

export function generateBiodataPdfBuffer(profile, { includeBaptism = false, lang = 'en' } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const t = LABELS[lang === 'ta' ? 'ta' : 'en'];

    // Header banner
    doc.rect(0, 0, doc.page.width, 96).fill('#172B4D');
    doc.fillColor('#C5A15A').fontSize(18).font('Helvetica-Bold').text(t.title, 48, 28);
    doc.fillColor('#FAF7F0').fontSize(10).font('Helvetica').text(t.subtitle, 48, 54);
    doc
      .fillColor('#C5A15A')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(`Matrimony ID: ${profile.matrimonyId}`, 48, 70);

    doc.y = 115;

    const addSection = (heading, rows) => {
      if (doc.y > 720) doc.addPage();
      doc.fillColor('#172B4D').fontSize(13).font('Helvetica-Bold').text(heading);
      doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor('#C5A15A').lineWidth(1).stroke();
      doc.moveDown(0.5);

      rows.forEach(([label, value]) => {
        if (!value) return;
        if (doc.y > 760) doc.addPage();
        doc
          .fillColor('#5E6C84')
          .fontSize(10)
          .font('Helvetica-Bold')
          .text(`${label}: `, { continued: true })
          .fillColor('#172B4D')
          .font('Helvetica')
          .text(String(value));
        doc.moveDown(0.2);
      });
      doc.moveDown(0.8);
    };

    const age = calculateAge(profile.dateOfBirth);
    addSection(t.personal, [
      ['Full Name', profile.fullName],
      ['Gender', profile.gender === 'FEMALE' ? 'Bride (Female)' : 'Groom (Male)'],
      ['Age / DOB', `${age} yrs (${new Date(profile.dateOfBirth).toLocaleDateString('en-IN')})`],
      ['Height', `${profile.heightCm} cm`],
      ['Marital Status', profile.maritalStatus.replace('_', ' ')],
      ['Mother Tongue', profile.motherTongue],
      ['Native Place', profile.nativePlace],
      ['Current Location', `${profile.currentLocation}, ${profile.district}, ${profile.state}, ${profile.country}`],
      ['About', profile.aboutMe],
    ]);

    if (profile.educationDetails || profile.careerDetails) {
      addSection(t.educationCareer, [
        ['Highest Education', profile.educationDetails?.highestEducation],
        ['Degree', profile.educationDetails?.degree],
        ['College / University', profile.educationDetails?.collegeUniversity],
        ['Profession', profile.careerDetails?.profession],
        ['Employment Type', profile.careerDetails?.employmentType],
        ['Working Location', profile.careerDetails?.workingLocation],
        ['Annual Income Range', profile.careerDetails?.annualIncomeRange],
      ]);
    }

    if (profile.spiritualDetails) {
      const sp = profile.spiritualDetails;
      const spiritualRows = [
        ['Denomination', sp.denominationName],
        ['Church Name', sp.churchName],
        ['Church Location', sp.churchLocation],
        ['Diocese / Parish', [sp.diocese, sp.parish].filter(Boolean).join(' / ')],
        ['Church Attendance', sp.churchAttendance],
        ['Ministry Involvement', sp.ministryInvolvement?.join(', ')],
        ['Family Prayer / Counselling', sp.willingForPrayer ? 'Willing' : 'Not Specified'],
      ];

      if (includeBaptism && sp.spiritualConsent) {
        spiritualRows.push(
          ['Baptized', sp.isBaptized ? 'Yes' : 'No'],
          ['Baptism Church', sp.baptismChurch],
          ['Baptism Type', sp.baptismType]
        );
      }

      addSection(t.spiritual, spiritualRows);
    }

    if (profile.familyDetails) {
      const fam = profile.familyDetails;
      addSection(t.family, [
        ['Father', `${fam.fatherName}${fam.fatherOccupation ? ` (${fam.fatherOccupation})` : ''}`],
        ['Mother', `${fam.motherName}${fam.motherOccupation ? ` (${fam.motherOccupation})` : ''}`],
        ['Family Type', fam.familyType],
        ['Siblings', `Total ${fam.siblingsCount} (Brothers: ${fam.brothersCount}, Sisters: ${fam.sistersCount}, Married: ${fam.marriedSiblings})`],
        ['Family Native Place', fam.familyNativePlace],
        ['Family Denomination & Church', `${fam.familyDenomination} - ${fam.familyChurch}`],
        ['Family Background', fam.familyBackground],
      ]);
    }

    if (profile.partnerPreferences) {
      const pref = profile.partnerPreferences;
      addSection(t.preferences, [
        ['Preferred Age Range', `${pref.minAge} - ${pref.maxAge} years`],
        ['Preferred Height Range', `${pref.minHeightCm} - ${pref.maxHeightCm} cm`],
        ['Preferred Denominations', pref.preferredDenominations?.join(', ') || 'Any Christian Denomination'],
        ['Preferred Locations', [...(pref.preferredDistricts || []), ...(pref.preferredStates || [])].join(', ') || 'Any'],
        ['Other Expectations', pref.otherExpectations],
      ]);
    }

    doc
      .fillColor('#5E6C84')
      .fontSize(8)
      .text(t.footer, 48, doc.page.height - 40, { align: 'center' });

    doc.end();
  });
}
