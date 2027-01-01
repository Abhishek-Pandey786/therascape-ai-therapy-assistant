// The crisis information, word for word as on the crisis page this app replaced
// (Helplines.test.tsx compares it with src/fixtures/helpPage.json). It uses no hooks or router, because
// the build also renders it into index.html for when the app cannot load.
type Card = {
  name: string
  calls?: { label: string; numbers: [shown: string, dial: string][]; after?: string }[]
  email?: string
  website?: [shown: string, url: string]
  about: string
}

const SECTIONS: { title: string; cards: Card[] }[] = [
  {
    title: 'National Crisis Helplines',
    cards: [
      {
        name: 'iCall Helpline',
        calls: [{ label: 'Call', numbers: [['022-25521111', '022-25521111'], ['+91-9152987821', '+91-9152987821']] }],
        email: 'icall@tiss.edu',
        website: ['icallhelpline.org', 'https://icallhelpline.org/'],
        about: 'iCall is a psychosocial helpline that offers counseling via telephone, email and chat to individuals in emotional distress. Available Monday to Saturday, 8:00 AM to 9:00 PM.',
      },
      {
        name: 'Tele-MANAS',
        calls: [{ label: 'Call', numbers: [['14416', '14416'], ['1-800-891-4416', '18008914416']], after: ' (Toll-Free)' }],
        about: "The Government of India's 24/7 toll-free mental health helpline.",
      },
    ],
  },
  {
    title: 'Specialized Crisis Support',
    cards: [
      {
        name: 'Vandrevala Foundation',
        calls: [{ label: 'Call', numbers: [['+91-9999666555', '+91-9999666555']] }],
        email: 'help@vandrevalafoundation.com',
        website: ['vandrevalafoundation.com', 'https://www.vandrevalafoundation.com/'],
        about: 'The Vandrevala Foundation provides 24/7 free counseling services and mental health resources to those who are in emotional distress.',
      },
      {
        name: 'AASRA',
        calls: [{ label: 'Call', numbers: [['022-27546669', '022-27546669']] }],
        email: 'aasrahelpline@yahoo.com',
        website: ['aasra.info', 'http://www.aasra.info/'],
        about: 'AASRA is a crisis intervention center for the lonely, distressed, and suicidal. Available 24/7.',
      },
      {
        name: 'Sneha India Foundation',
        calls: [{ label: 'Call', numbers: [['044-24640050', '044-24640050']] }],
        email: 'help@snehaindia.org',
        website: ['snehaindia.org', 'https://www.snehaindia.org/'],
        about: 'Sneha provides crisis intervention and emotional support for people in distress.',
      },
    ],
  },
  {
    title: 'Additional Resources',
    cards: [
      {
        name: 'Emergency Services',
        calls: [
          { label: 'Emergency', numbers: [['112', '112']], after: ' (Pan-India)' },
          { label: 'Police', numbers: [['100', '100']] },
          { label: 'Ambulance', numbers: [['108', '108']] },
        ],
        about: 'For immediate medical emergencies or if you are in danger, call these emergency numbers immediately.',
      },
    ],
  },
]

const SAFETY = [
  "If you're having thoughts of suicide, please reach out to one of the helplines above immediately.",
  'Remove any dangerous objects from your environment.',
  'Stay connected with trusted friends or family members.',
  "Consider going to your nearest emergency room if you're in immediate danger.",
  'Remember that these feelings are temporary and help is available.',
]

function HelplineCard({ name, calls, email, website, about }: Card) {
  return (
    <div className="helpline">
      <h3>{name}</h3>
      {calls?.map(({ label, numbers, after }) => (
        <div className="contact-method" key={label}>
          {label}:{' '}
          {numbers.map(([shown, dial], i) => (
            <span key={dial}>
              {i > 0 && ' / '}
              <a href={`tel:${dial}`}>{shown}</a>
            </span>
          ))}
          {after}
        </div>
      ))}
      {email && (
        <div className="contact-method">
          Email: <a href={`mailto:${email}`}>{email}</a>
        </div>
      )}
      {website && (
        <div className="contact-method">
          Website: <a href={website[1]} target="_blank" rel="noopener">{website[0]}</a>
        </div>
      )}
      <p>{about}</p>
    </div>
  )
}

export const DISCLAIMER =
  "TheraScape is not a replacement for professional mental health treatment. If you're experiencing a crisis, please contact a mental health professional or helpline."

export function HelpContent() {
  return (
    <div className="help">
      <section className="card">
        <h1>Crisis Helplines</h1>
        <p>Emergency contacts and resources for immediate support in India</p>
        {/* Extra shortcuts to numbers listed below */}
        <div className="calls">
          <a href="tel:14416">Call Tele-MANAS 14416</a>
          <a href="tel:18008914416">Call 1-800-891-4416</a>
          <a href="tel:112">Call 112</a>
        </div>
      </section>

      <section className="card card--alert">
        <h2>If you are in immediate danger or having thoughts of harming yourself or others</h2>
        <p>Call emergency services (112 in India) or go to your nearest emergency room.</p>
        <p>The following helplines and resources are available to provide support during a crisis. Many offer support via phone, text, or chat.</p>
      </section>

      {SECTIONS.map(({ title, cards }) => (
        <section className="card" key={title}>
          <h2>{title}</h2>
          {cards.map((card) => <HelplineCard key={card.name} {...card} />)}
        </section>
      ))}

      <section className="card">
        <h3>Safety Information</h3>
        <ul>{SAFETY.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      </section>

      <section className="card disclaimer">
        <p>{DISCLAIMER}</p>
      </section>
    </div>
  )
}
