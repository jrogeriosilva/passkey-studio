import { useState, type ReactNode } from 'react';

function Plate({ caption, children }: { caption: string; children: ReactNode }) {
  return <figure className="payload-plate"><figcaption>{caption}</figcaption>{children}</figure>;
}

function Node({
  title,
  children,
  tone = '',
  className = '',
}: {
  title: string;
  children: ReactNode;
  tone?: string;
  className?: string;
}) {
  return <div className={`payload-node ${tone} ${className}`.trim()}><strong>{title}</strong><div>{children}</div></div>;
}

const ceremonyFilters = [
  ['all', 'All fields'],
  ['register', 'Registration'],
  ['login', 'Authentication'],
] as const;

export function CredentialDiagram() {
  const [filter, setFilter] = useState<'all' | 'register' | 'login'>('all');
  const fieldState = (scope: 'register' | 'login' | 'both') => {
    if (filter === 'all') return '';
    return scope === 'both' || scope === filter ? 'is-highlighted' : 'is-dimmed';
  };
  return <Plate caption="Registration and authentication return different fields in the same credential envelope.">
    <div className="payload-format-tabs payload-filter-tabs" role="group" aria-label="Highlight ceremony fields">
      {ceremonyFilters.map(([id, label]) => (
        <button
          key={id}
          type="button"
          data-tone={id === 'register' ? 'blue' : id === 'login' ? 'green' : undefined}
          aria-pressed={filter === id}
          onClick={() => setFilter(id)}
        >
          {label}
        </button>
      ))}
    </div>
    <div className={`payload-tree ${filter !== 'all' ? 'has-filter' : ''}`} data-filter={filter}>
      <div className="payload-root"><Node title="PublicKeyCredential" className={filter !== 'all' ? 'is-highlighted' : ''}>Returned by create() / get()</Node></div>
      <div className="payload-branches metadata">
        <Node title="id / rawId">Credential identifier<small>base64url / ArrayBuffer</small></Node>
        <Node title="type"><code>"public-key"</code></Node>
        <Node title="response" className={filter !== 'all' ? 'is-highlighted' : ''}>Ceremony payload</Node>
      </div>
      <div className="payload-response-label">response fields</div>
      <div className="payload-branches response-fields">
        <Node title="attestationObject" tone="blue" className={fieldState('register')}>CBOR map<small>fmt · authData · attStmt</small><em>Registration</em></Node>
        <Node title="authenticatorData" tone="green" className={fieldState('login')}>Binary frame<small>rpIdHash · flags · signCount</small><em>Authentication</em></Node>
        <Node title="clientDataJSON" className={fieldState('both')}>UTF-8 JSON<small>type · challenge · origin</small><em>Both ceremonies</em></Node>
        <Node title="signature" tone="green" className={fieldState('login')}>Cryptographic signature<small>authenticatorData ‖ clientDataHash</small><em>Authentication</em></Node>
        <Node title="userHandle" tone="green" className={fieldState('login')}>User identifier<small>May be null</small><em>Authentication</em></Node>
      </div>
    </div>
    <p className="payload-note">During registration, authenticator data is embedded in attestationObject as authData. The browser creates clientDataJSON and sends only its SHA-256 hash to a CTAP2 authenticator.</p>
  </Plate>;
}

const formats = [
  ['none', 'No attestation statement', '{}'],
  ['packed', 'Compact attestation', '{ alg, sig, x5c? }'],
  ['fido-u2f', 'Legacy U2F compatibility', '{ sig, x5c }'],
  ['tpm', 'Trusted Platform Module', '{ ver, alg, sig, certInfo, pubArea, … }'],
  ['android-key', 'Android Keystore', '{ alg, sig, x5c }'],
  ['apple', 'Apple anonymous attestation', '{ x5c }'],
];

export function AttestationDiagram() {
  const [selected, setSelected] = useState(0);
  const activeFormat = formats[selected];
  const isNone = activeFormat[0] === 'none';
  return <Plate caption="The registration response contains a CBOR map with three top-level keys.">
    <div className="payload-root"><Node title="attestationObject" tone="blue">CBOR map · 3 keys</Node></div>
    <div className="payload-branches metadata">
      <Node title="fmt" tone="purple" className="is-linked">
        Format identifier
        <small>Defines how to interpret attStmt</small>
      </Node>
      <Node title="authData" tone="blue">Authenticator data bytes<small>Binary frame + credential public key</small></Node>
      <Node title="attStmt" tone="amber" className={isNone ? 'is-muted-link' : 'is-linked'}>
        Attestation statement
        <small>Structure depends on fmt</small>
      </Node>
    </div>
    <h4 className="payload-subheading">Explore an attestation format</h4>
    <div className="payload-format-tabs" role="group" aria-label="Attestation format">{formats.map(([name], i) => <button key={name} type="button" aria-pressed={i === selected} onClick={() => setSelected(i)}>{name}</button>)}</div>
    <div className="payload-format-detail" aria-live="polite">
      <div key={activeFormat[0]} className="payload-format-detail-inner">
        <div><strong>{activeFormat[0]}</strong><p>{activeFormat[1]}</p></div>
        <code>{activeFormat[2]}</code>
      </div>
    </div>
    <p className="payload-note">Illustrative field names. The attestation preference defaults to none; direct is a request, not a guarantee. Verify the returned format under relying party policy. fmt: none has an empty attStmt and no attestation signature.</p>
  </Plate>;
}

type ByteLink = 'flags' | 'at' | 'ed';

export function ByteDiagram() {
  const [selected, setSelected] = useState<ByteLink | null>(null);
  const [hovered, setHovered] = useState<ByteLink | null>(null);
  const active = hovered ?? selected;
  const toggle = (link: ByteLink) => setSelected(current => current === link ? null : link);
  const interactive = (link: ByteLink) => ({
    onMouseEnter: () => setHovered(link),
    onMouseLeave: () => setHovered(current => current === link ? null : current),
    onFocus: () => setHovered(link),
    onBlur: () => setHovered(current => current === link ? null : current),
    onClick: () => toggle(link),
    'aria-pressed': selected === link,
  });

  const flags = [
    ['7', 'ED', 'Extensions', 'ed'],
    ['6', 'AT', 'Attested data', 'at'],
    ['5', '—', 'Reserved', null],
    ['4', 'BS', 'Backup state', null],
    ['3', 'BE', 'Backup eligible', null],
    ['2', 'UV', 'User verified', null],
    ['1', '—', 'Reserved', null],
    ['0', 'UP', 'User present', null],
  ] as const;

  const byteClass = (link: ByteLink | null) => {
    if (!active) return '';
    return active === link ? 'is-highlighted' : 'is-dimmed';
  };

  return <Plate caption="A 37-byte header precedes the optional attested credential data and extensions.">
    <div className={`payload-byte-explorer ${active ? 'has-link' : ''}`} data-link={active ?? undefined}>
      <div className="payload-bytes">
        <Node title="rpIdHash" tone="blue" className={byteClass(null)}><b>0–31</b><small>32 bytes · SHA-256(rpId)</small></Node>
        <button type="button" className={`payload-node payload-node-interactive purple ${byteClass('flags')}`} {...interactive('flags')}>
          <strong>flags</strong>
          <div><b>32</b><small>1 byte · bitmask</small></div>
        </button>
        <Node title="signCount" tone="green" className={byteClass(null)}><b>33–36</b><small>4 bytes · uint32 BE</small></Node>
        <button type="button" className={`payload-node payload-node-interactive amber ${byteClass('at')}`} {...interactive('at')}>
          <strong>attestedCredentialData</strong>
          <div><b>37+</b><small>Variable · only when AT = 1</small></div>
        </button>
        <button type="button" className={`payload-node payload-node-interactive ${byteClass('ed')}`} {...interactive('ed')}>
          <strong>extensions</strong>
          <div><b>Trailing</b><small>CBOR · only when ED = 1</small></div>
        </button>
      </div>
      <h4 className="payload-subheading">Flags byte <span>Most significant bit → least significant bit</span></h4>
      <div className={`payload-flags ${active === 'flags' ? 'is-group-highlighted' : ''}`}>
        {flags.map(([bit, flag, label, link]) => {
          const isMatch = active === 'flags' || (active !== null && active === link);
          const cls = `${flag === '—' ? 'reserved' : ''} ${active ? (isMatch ? 'is-highlighted' : 'is-dimmed') : ''}`.trim();
          if (link) {
            return (
              <button key={bit} type="button" className={`payload-flag-tile payload-flag-interactive ${cls}`} {...interactive(link)}>
                <small>bit {bit}</small><strong>{flag}</strong><span>{label}</span>
              </button>
            );
          }
          return (
            <div key={bit} className={`payload-flag-tile ${cls}`}>
              <small>bit {bit}</small><strong>{flag}</strong><span>{label}</span>
            </div>
          );
        })}
      </div>
      <h4 className="payload-subheading">Attested credential data <span>Present only when AT = 1</span></h4>
      <div className={`payload-attested ${active === 'at' ? 'is-group-highlighted' : active ? 'is-dimmed' : ''}`}>
        <Node title="AAGUID">16 bytes<small>Model identifier; may be all zeros</small></Node>
        <Node title="credentialIdLength">2 bytes · uint16 BE<small>Length of the following ID</small></Node>
        <Node title="credentialId">Variable length<small>Credential identifier</small></Node>
        <Node title="credentialPublicKey" tone="blue">CBOR COSE_Key<small>Public key for verification</small></Node>
      </div>
    </div>
    <p className="payload-note">Read the outer frame byte by byte. Only the embedded COSE key and extensions are CBOR; the entire structure is not a CBOR object. Layout is schematic, not to scale.</p>
  </Plate>;
}

const lifecycleFlows = [
  { title: 'Registration', api: 'navigator.credentials.create()', tone: 'blue', steps: ['Server issues challenge + RP + user', 'Browser requests credential creation', 'Authenticator creates a key pair', 'Server verifies response and stores public key'], result: 'attestationObject + clientDataJSON' },
  { title: 'Authentication', api: 'navigator.credentials.get()', tone: 'green', steps: ['Server issues a fresh challenge', 'Browser requests an assertion', 'Authenticator signs using the private key', 'Server verifies the assertion signature'], result: 'authenticatorData + signature + clientDataJSON' },
] as const;

export function LifecycleDiagram() {
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);
  const activeStep = hoveredStep ?? selectedStep;
  return <Plate caption="Registration creates a credential. Authentication proves possession.">
    <div className={`payload-lifecycle ${activeStep !== null ? 'has-active' : ''}`}>
      {lifecycleFlows.map(flow => (
        <div className={`payload-flow ${flow.tone}`} key={flow.title}>
          <h4>{flow.title}</h4>
          <code>{flow.api}</code>
          <ol>
            {flow.steps.map((step, i) => {
              const stateClass = activeStep === i ? 'is-active' : activeStep !== null && i < activeStep ? 'is-passed' : '';
              return (
                <li key={step} className={stateClass}>
                  <button
                    type="button"
                    className="payload-flow-step"
                    aria-pressed={selectedStep === i}
                    onMouseEnter={() => setHoveredStep(i)}
                    onMouseLeave={() => setHoveredStep(current => current === i ? null : current)}
                    onFocus={() => setHoveredStep(i)}
                    onBlur={() => setHoveredStep(current => current === i ? null : current)}
                    onClick={() => setSelectedStep(current => current === i ? null : i)}
                  >
                    {step}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className={`payload-flow-result ${activeStep === 3 ? 'is-active' : ''}`}>
            <small>Response fields</small>
            <code>{flow.result}</code>
          </div>
        </div>
      ))}
    </div>
    <p className="payload-note">The private key is not sent to the relying party. Explore each exchange in the Sequence view above.</p>
  </Plate>;
}
