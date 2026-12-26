import {
    IsometricLaptop,
    IsometricServer,
    IsometricUsbKey,
    IsometricHello,
    IsometricPhone,
    IsoPlinth,
} from './IsometricDevices';
import { useEffect, useId, type CSSProperties } from 'react';
import { IsometricStage } from './IsometricStage';
import type { Ceremony, Mode, Step } from '../data/types';
import type { Translations } from '../data/content';

declare global {
    interface Window {
        __ready?: boolean;
        __isoDuration?: number;
    }
}

function seeded(n: number) {
    let s = n >>> 0;
    return () => {
        s ^= s << 13;
        s >>>= 0;
        s ^= s >>> 17;
        s ^= s << 5;
        s >>>= 0;
        return (s >>> 0) / 4294967296;
    };
}

function qrPattern() {
    const N = 21,
        g: boolean[][] = [],
        r = seeded(20260903);
    for (let y = 0; y < N; y++) {
        g[y] = [];
        for (let x = 0; x < N; x++) g[y][x] = r() < 0.45;
    }
    const finder = (ox: number, oy: number) => {
        for (let y = 0; y < 7; y++)
            for (let x = 0; x < 7; x++) {
                const edge = x === 0 || y === 0 || x === 6 || y === 6;
                const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
                g[oy + y][ox + x] = edge || core;
            }
        for (let i = -1; i < 8; i++) {
            if (g[oy + i] && g[oy + i][ox - 1] !== undefined && ox - 1 >= 0) g[oy + i][ox - 1] = false;
            if (g[oy + i] && ox + 7 < N) g[oy + i][ox + 7] = false;
            if (oy - 1 >= 0 && g[oy - 1][ox + i] !== undefined && ox + i >= 0 && ox + i < N)
                g[oy - 1][ox + i] = false;
            if (oy + 7 < N && ox + i >= 0 && ox + i < N) g[oy + 7][ox + i] = false;
        }
    };
    finder(0, 0);
    finder(N - 7, 0);
    finder(0, N - 7);
    return g;
}

const QR = qrPattern();

function Qr({
    x,
    y,
    cell,
    className = 'qr',
}: {
    x: number;
    y: number;
    cell: number;
    className?: string;
}) {
    return (
        <g className={className} transform={`translate(${x},${y})`}>
            {QR.flatMap((row, r) =>
                row.map((on, c) =>
                    on ? <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} /> : null,
                ),
            )}
        </g>
    );
}

/** Easing helpers for deterministic bottom-up isometric layer build */
function clamp01(v: number): number {
    return Math.max(0, Math.min(1, v));
}

function easeOutBack(x: number, overshoot = 1.45): number {
    const t = clamp01(x);
    const c1 = overshoot;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function readPinnedTime(): number | null {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('t');
    if (raw === null || raw.trim() === '') return null;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : null;
}

function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MASTER_DURATION = 2.4;

interface Props {
    T: Translations;
    mode: Mode;
    paused: boolean;
    step: Step;
}

export function CeremonyScene({ T, mode, step, ceremony, paused }: Props & { ceremony: Ceremony }) {
    const id = useId();
    const pinned = readPinnedTime();
    const reduced = prefersReducedMotion();
    const isPinned = pinned !== null || reduced;
    const clock = pinned !== null ? pinned : 1.25;

    useEffect(() => {
        window.__isoDuration = MASTER_DURATION;
        window.__ready = true;
    }, [ceremony, pinned]);

    // Staggered bottom-up build progress (physical Z order: ground grid -> base devices -> upper Z layers)
    const clientBuild = easeOutBack((clock - 0.08) / 0.42, 1.4);
    const rpBuild = easeOutBack((clock - 0.16) / 0.42, 1.4);
    const authBuild = easeOutBack((clock - 0.24) / 0.44, 1.45);

    const clientOpacity = clamp01((clock - 0.05) / 0.22);
    const rpOpacity = clamp01((clock - 0.12) / 0.22);
    const authOpacity = clamp01((clock - 0.2) / 0.24);
    const upperOpacity = clamp01((clock - 0.3) / 0.25);

    // Active Z-lift (lift along Z = negative screen Y, never scale)
    const rpLift = step.who === 'rp' ? -6 : 0;
    const clientLift = step.who === 'client' ? -6 : 0;
    const authLift = step.who === 'auth' ? -6 : 0;

    // Deterministic packet progress (0..1) along active conduit
    const packetProgress = clamp01((clock - 0.5) / 1.2);

    // True isometric node coordinates (every connecting vector runs at exact ±30° iso angle):
    // - Client at (340, 254)
    // - Server at (582, 114) -> dx = +242, dy = -140 (242/140 = 1.7286 ≈ √3, exact 30° -Y iso axis)
    const clientPos: [number, number] = [340, 254];
    const rpPos: [number, number] = [582, 114];

    // Authenticator positions on true 30° axes relative to Client (340, 254):
    // - Hello: biometric enclave up-left along -X iso axis at (156, 148) + TPM stacked along +Z above laptop
    // - Phone: down-right in front of laptop along +X iso axis at (480, 336) -> dx = +140, dy = +82 (140/82 = 1.707 ≈ √3)
    const usbInserted = ['inserted', 'blink', 'touch', 'signed', 'done'].includes(step.st);
    const helloPos: [number, number] = [156, 148];
    const phonePos: [number, number] = [480, 336];

    const helloVerified = ['match', 'sign', 'done'].includes(step.st);
    const usingTpm = ceremony === 'hello' && step.who === 'auth' && step.st === 'sign';

    // Phone hybrid tunnel state
    const phoneTunnel = ceremony === 'phone' && ['ble', 'prompt', 'sign', 'return'].includes(step.st);
    const tunnelTransfer = phoneTunnel && !!step.pkt && (step.pkt.from === 'auth' || step.pkt.to === 'auth');
    // 3D isometric elevated sky-bridge tunnel between Laptop top (320, 148) and Phone top (456, 246)
    const phoneTunnelForward: Array<[number, number]> = [
        [320, 148],
        [320, 88],
        [456, 166.5],
        [456, 246],
    ];
    const phoneTunnelPathD = `M${phoneTunnelForward.map(p => `${p[0]} ${p[1]}`).join('L')}`;
    const packet = step.pkt;

    // Compute true isometric packet path & interpolated packet coordinates
    let transferPath: string | null = null;
    let packetCoord: [number, number] | null = null;

    if (packet) {
        if (ceremony === 'phone' && (packet.from === 'auth' || packet.to === 'auth')) {
            const pts: Array<[number, number]> =
                packet.from === 'auth' ? [...phoneTunnelForward].reverse() : phoneTunnelForward;
            transferPath = `M${pts.map(p => `${p[0]} ${p[1]}`).join('L')}`;
            const seg = packetProgress * 3;
            const idx = Math.min(2, Math.floor(seg));
            const f = seg - idx;
            packetCoord = [
                pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * f,
                pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * f,
            ];
        } else {
            // Terminate at visible device edges so the arrow never hides under a plinth.
            const local = packet.from === 'auth' || packet.to === 'auth';
            const nodeMap: Record<'rp' | 'client' | 'auth', [number, number]> = {
                rp: [516, 151],
                client: !local ? [403, 217] : ceremony === 'usb' ? [365, 246] : [272, 204],
                auth: ceremony === 'usb' ? [386, 260] : [207, 166],
            };
            const fromPt = nodeMap[packet.from];
            const toPt = nodeMap[packet.to];
            transferPath = `M${fromPt[0]} ${fromPt[1]}L${toPt[0]} ${toPt[1]}`;
            packetCoord = [
                fromPt[0] + (toPt[0] - fromPt[0]) * packetProgress,
                fromPt[1] + (toPt[1] - fromPt[1]) * packetProgress,
            ];
        }
    }

    return (
        <svg
            viewBox="30 0 740 500"
            data-tpm={usingTpm}
            className={`scene isometric-scene ${isPinned ? 'iso-pinned' : ''}`}
            role="img"
            aria-label={`${T.nodeRp}, ${T.nodeClient}, ${T[ceremony].auth}. ${step.t}`}
        >
            <defs>
                <marker
                    id={`${id}-arrow`}
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                >
                    <path d="M0 1.5L8 5L0 8.5" fill="none" stroke="var(--flow)" strokeWidth="1.6" />
                </marker>
            </defs>

            <IsometricStage paused={paused} focus={usingTpm ? 'tpm' : step.who === 'auth' ? ceremony : step.who} state={step.st} transfer={!!packet} pinned={pinned}>
                {/* LAYER 1: Isometric Ground Conduits (strictly aligned to ±30° isometric axes) */}
                <g className="iso-build-upper" opacity={upperOpacity}>
                    {/* HTTPS · WebAuthn conduit along -Y iso axis: Client (340, 254) -> Server (582, 114) */}
                    <line
                        x1="403" y1="217" x2="516" y2="151"
                        className="iso-conduit"
                    />
                    <text
                        x={ceremony === 'phone' ? 582 : 539}
                        y={ceremony === 'phone' ? 226 : 223}
                        className="iso-protocol"
                    >
                        HTTPS · WebAuthn
                    </text>

                    {/* Ceremony-specific ground bus conduits */}
                    {ceremony === 'usb' && (
                        <text x="509" y="265" className="iso-protocol">CTAP2 · USB HID</text>
                    )}

                    {ceremony === 'hello' && (
                        <line
                            x1="272" y1="204" x2="207" y2="166"
                            className="iso-conduit"
                        />
                    )}
                </g>

                {/* LAYER 3: Server (Relying Party) at (582, 114) */}
                <g
                    className={`iso-device iso-build-rp ${step.who === 'rp' ? 'iso-active' : ''}`}
                    transform={`translate(${rpPos[0]} ${rpPos[1] + (1 - rpBuild) * 42})`}
                    opacity={rpOpacity}
                >
                    <g className="iso-lift" style={{ '--iso-lift': `${rpLift}px` } as CSSProperties}>
                        <IsometricServer active={step.who === 'rp'} verified={step.st === 'done'} />
                    </g>
                    <text x="0" y="62">
                        {T.nodeRp}
                    </text>
                    <text x="0" y="80" className="iso-sub">
                        {T.domain}
                    </text>
                </g>

                {/* LAYER 4: Ceremony Authenticator Nodes (Back-to-Front isometric painter's order) */}
                {ceremony === 'hello' && (
                    <g
                        className={`iso-device iso-build-auth ${step.who === 'auth' ? 'iso-active' : ''}`}
                        transform={`translate(${helloPos[0]} ${helloPos[1] + (1 - authBuild) * 44})`}
                        opacity={authOpacity}
                    >
                        <g className="iso-lift" style={{ '--iso-lift': `${authLift}px` } as CSSProperties}>
                            <IsoPlinth w={72} d={72} h={5} active={step.who === 'auth'} />
                            <g transform="translate(0 -8)">
                                <IsometricHello
                                    scanning={step.st === 'scan'}
                                    verified={helloVerified}
                                />
                            </g>
                        </g>
                        <text x="0" y="60">
                            Windows Hello
                        </text>
                        <text x="0" y="78" className="iso-sub">
                            {step.st === 'scan' ? T.helloSteps.sensorVal : 'Biometric UV'}
                        </text>
                    </g>
                )}

                {/* LAYER 5: Browser (Client Laptop) at (340, 254) */}
                <g
                    className={`iso-device iso-build-client ${step.who === 'client' ? 'iso-active' : ''}`}
                    transform={`translate(${clientPos[0]} ${clientPos[1] + (1 - clientBuild) * 40})`}
                    opacity={clientOpacity}
                >
                    <g className="iso-lift" style={{ '--iso-lift': `${clientLift}px` } as CSSProperties}>
                        <IsometricLaptop
                            showTpm={usingTpm}
                            active={step.who === 'client'}
                            screen={
                                ceremony === 'phone' && ['qr', 'phone-in'].includes(step.st) ? (
                                    <g className="iso-qr-reveal">
                                        <rect x="10" y="15" width="40" height="40" rx="2" fill="var(--ink)" stroke="none" />
                                        <g fill="var(--bg)" stroke="none">
                                            <Qr x={13.2} y={18.2} cell={1.6} />
                                        </g>
                                    </g>
                                ) : undefined
                            }
                        />

                        {ceremony === 'usb' && (
                            <IsometricUsbKey touching={step.st === 'touch'} blinking={step.st === 'blink'}
                                signed={step.st === 'signed' || step.st === 'done'} />
                        )}
                    </g>

                    <text x="-20" y="68">
                        {T.nodeClient}
                    </text>
                    <text x="-20" y="86" className="iso-sub">
                        navigator.credentials.{mode === 'login' ? 'get' : 'create'}()
                    </text>
                </g>

                {/* LAYER 6: Foreground Authenticator Nodes along +X iso axis in front of Laptop */}
                {ceremony === 'phone' && (
                    <>
                        {/* Isometric Optical QR Scan Frustum from Laptop QR to Phone rear camera */}
                        {step.st === 'phone-in' && (
                            <g className="iso-qr-frustum" opacity={upperOpacity}>
                                <polygon
                                    points="312,172 474,250 474,264 312,204"
                                    className="iso-scan-cone"
                                />
                                <line
                                    x1="312"
                                    y1="188"
                                    x2="474"
                                    y2="257"
                                    stroke="var(--flow)"
                                    strokeDasharray="4 4"
                                    strokeWidth="1.5"
                                />
                            </g>
                        )}

                        <g
                            className={`iso-device iso-build-auth ${step.who === 'auth' ? 'iso-active' : ''}`}
                            transform={`translate(${phonePos[0]} ${phonePos[1] + (1 - authBuild) * 44})`}
                            opacity={authOpacity}
                        >
                            <g className="iso-lift" style={{ '--iso-lift': `${authLift}px` } as CSSProperties}>
                                <IsometricPhone state={step.phone ?? 'off'} active={step.who === 'auth'} />
                            </g>
                            <text x="64" y="18" style={{ textAnchor: 'start' }}>
                                {T.phone.auth}
                            </text>
                            <text x="64" y="36" className="iso-sub" style={{ textAnchor: 'start' }}>
                                {step.phone === 'ok'
                                    ? T.phSigned
                                    : step.phone === 'prompt'
                                      ? T.phTouch
                                      : 'CTAP2 · Hybrid'}
                            </text>
                        </g>

                        {/* Isometric BLE Waves & 3D Sky-Bridge Encrypted Tunnel */}
                        {phoneTunnel && (
                            <g className="iso-tunnel-group" opacity={upperOpacity}>
                                <path
                                    d={phoneTunnelPathD}
                                    fill="none"
                                    stroke="var(--flow)"
                                    strokeDasharray="5 5"
                                    strokeWidth="1.6"
                                    className="iso-tunnel-shell"
                                />
                                {/* Elevated isometric relay node on the tunnel bridge (388, 127.25) */}
                                <g
                                    key={tunnelTransfer ? `relay-${packet?.from}-${packet?.to}` : 'relay-idle'}
                                    className={tunnelTransfer ? 'iso-relay-node iso-relay-active' : 'iso-relay-node'}
                                >
                                    <polygon
                                        points="388,117.25 405.32,127.25 388,137.25 370.68,127.25"
                                        className="iso-top"
                                        stroke="var(--flow)"
                                    />
                                    {tunnelTransfer && (
                                        <polygon
                                            points="388,117.25 405.32,127.25 388,137.25 370.68,127.25"
                                            className="iso-relay-ring"
                                        />
                                    )}
                                </g>
                                <text x="416" y="89" className="iso-protocol">
                                    {T.tunnelLbl}
                                </text>
                                {/* Isometric BLE proximity arcs between Laptop and Phone */}
                                <g className="iso-ble-group" fill="none" stroke="var(--flow)" strokeWidth="1.5" strokeLinecap="round">
                                    <path d="M410 282Q432 276 434 300" className="iso-ble-wave iso-ble-wave-1" />
                                    <path d="M420 274Q446 266 448 296" className="iso-ble-wave iso-ble-wave-2" />
                                </g>
                                <text x="480" y="415" className="iso-protocol">
                                    {T.bleLbl}
                                </text>
                            </g>
                        )}
                    </>
                )}

                {ceremony === 'usb' && (
                    <g opacity={authOpacity} transform="translate(486 308)">
                        <path
                            className="iso-usb-leader"
                            d={usbInserted ? 'M-79 -36L12 17V33' : 'M12 16V33'}
                            fill="none"
                            stroke="var(--muted)"
                        />
                        <text x="16" y="52">
                            {T.usb.auth}
                        </text>
                        <text x="16" y="70" className="iso-sub">
                            {step.st === 'blink'
                                ? T.keyHint
                                : step.st === 'touch'
                                  ? T.tapConfirmed
                                  : step.st === 'signed'
                                    ? mode === 'login'
                                        ? T.keySigned
                                        : T.keyCreated
                                    : 'CTAP2'}
                        </text>
                    </g>
                )}
                {/* Foreground: Active Data Transfer Packet & Isometric Signal Trail */}
                {transferPath && packetCoord && (
                    <g
                        key={`${packet?.from}-${packet?.to}-${packet?.label}`}
                        className="iso-transfer-group"
                        data-insert={step.st === 'inserted'}
                        opacity={upperOpacity}
                    >
                        <path
                            d={transferPath}
                            className="iso-transfer"
                            markerEnd={`url(#${id}-arrow)`}
                        />
                        <path d={transferPath} pathLength="1" className="iso-trace" />
                        {isPinned ? (
                            <>
                                <circle cx={packetCoord[0]} cy={packetCoord[1]} r={step.st === 'inserted' ? 6.2 : 8} className="iso-packet-halo" />
                                <circle cx={packetCoord[0]} cy={packetCoord[1]} r={step.st === 'inserted' ? 3.8 : 5} className="iso-packet-dot" />
                            </>
                        ) : (
                            <>
                                <g className="iso-packet" style={{ offsetPath: `path('${transferPath}')` }}>
                                    <circle r={step.st === 'inserted' ? 6.2 : 8} className="iso-packet-halo" />
                                    <circle r={step.st === 'inserted' ? 3.8 : 5} className="iso-packet-dot" />
                                </g>
                                <g style={{ offsetPath: `path('${transferPath}')`, offsetDistance: '100%', offsetRotate: '0deg' }}>
                                    <circle r={step.st === 'inserted' ? 6 : 8} className="iso-arrival" />
                                    <circle r={step.st === 'inserted' ? 6 : 8} className="iso-arrival iso-arrival-outer" />
                                </g>
                            </>
                        )}
                    </g>
                )}

            </IsometricStage>

            {/* Bottom status readout bar */}
            <text x="400" y="488" key={step.t} className="iso-message">
                {usingTpm ? step.t : packet?.label ?? step.message ?? step.t}
            </text>
        </svg>
    );
}
