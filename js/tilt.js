// Notices when the phone tips toward the floor or the ceiling.
const LEVEL = 0.35;     // Nearly upright, as it is on a forehead.
const TILTED = 0.6;     // Tipped a bit over a third of the way.

const radians = (degrees) => (degrees * Math.PI) / 180;

// 1 when the screen faces the ceiling, -1 when it faces the floor, and 0 when
// upright. It works the same however the phone is turned.
export const facingUp = (beta, gamma) => Math.cos(radians(beta)) * Math.cos(radians(gamma));

// Calls you back with "down", "up", and then "level" once it's upright again.
// Start this right from a tap, because iPhones only ask permission then.
export async function watchTilt(onTilt) {
  const Sensor = window.DeviceOrientationEvent;
  let allowed = Boolean(Sensor);
  if (Sensor?.requestPermission) {
    allowed = await Sensor.requestPermission().then((answer) => answer === 'granted', () => false);
  }

  let working = false;
  let ready = false;     // It has to be upright before a tilt counts.
  const listen = ({ beta, gamma }) => {
    if (beta === null || gamma === null) return;
    working = true;
    const facing = facingUp(beta, gamma);
    if (!ready && Math.abs(facing) < LEVEL) {
      ready = true;
      onTilt('level');
    } else if (ready && Math.abs(facing) > TILTED) {
      ready = false;
      onTilt(facing > 0 ? 'up' : 'down');
    }
  };
  if (allowed) window.addEventListener('deviceorientation', listen);
  return {
    working: () => working,
    stop: () => window.removeEventListener('deviceorientation', listen),
  };
}
