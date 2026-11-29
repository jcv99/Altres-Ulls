import { Img } from 'remotion';
import aisha from '../docs/ilustracio/imatges/characters-reference-style/aisha1.png';
import carme from '../docs/ilustracio/imatges/characters-reference-style/carme1.png';
import joan from '../docs/ilustracio/imatges/characters-reference-style/joan1.png';
import nuria from '../docs/ilustracio/imatges/characters-reference-style/nuria1.png';
import omar from '../docs/ilustracio/imatges/characters-reference-style/omar1.png';
import pep from '../docs/ilustracio/imatges/characters-reference-style/pep1.png';
import rosa from '../docs/ilustracio/imatges/characters-reference-style/rosa1.png';
import sergi from '../docs/ilustracio/imatges/characters-reference-style/sergi1.png';
import toni from '../docs/ilustracio/imatges/characters-reference-style/toni1.png';
import wei from '../docs/ilustracio/imatges/characters-reference-style/wei1.png';

const groups = [
  [['Aisha', aisha], ['Carme', carme], ['Joan', joan], ['Núria', nuria], ['Omar', omar]],
  [['Pep', pep], ['Rosa', rosa], ['Sergi', sergi], ['Toni', toni], ['Wei', wei]],
];

export function SupportingCast() {
  return (
    <div style={{
      position: 'relative',
      width: 1070,
      height: 740,
      display: 'grid',
      gridTemplateRows: '1fr 1fr',
      gap: 16,
    }}>
      {groups.map((group) => (
        <div key={group[0][0]} style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          alignItems: 'end',
          padding: '0 11px',
          border: '1px solid #e0c8a6',
          borderRadius: 12,
          background: 'linear-gradient(180deg, #f3e6c9 0%, #f7eed8 72%, #e8d7b6 100%)',
          boxShadow: '0 18px 50px #0b100f66',
        }}>
          {group.map(([name, artwork]) => (
            <figure key={name} style={{ margin: 0, position: 'relative', minWidth: 0, height: 358, textAlign: 'center' }}>
              <Img src={artwork} alt="" style={{
                position: 'absolute',
                left: '50%',
                top: 0,
                width: 215,
                height: 322,
                transform: 'translateX(-50%)',
                objectFit: 'contain',
              }} />
              <figcaption style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 12,
                color: '#23362d',
                font: 'normal 28px/1 Georgia, "Times New Roman", serif',
              }}>{name}</figcaption>
            </figure>
          ))}
        </div>
      ))}
    </div>
  );
}
