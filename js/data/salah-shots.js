// The postures a clip or photo can be supplied for, and what each one must show
export const SALAH_SHOTS = {
  stand: 'Standing upright, arms at the sides',
  takbir: 'Raising both hands to the ears or shoulders',
  folded: 'Standing, right hand over left on the chest',
  ruku: 'Bowing: back level, hands holding the knees',
  sujud: 'Prostrating: forehead, nose, palms, knees and toes on the floor',
  sit: 'Sitting between the two prostrations',
  tashahhud: 'Sitting, raising the right index finger',
  'salam-right': 'Sitting, turning the head to the right',
  'salam-left': 'Sitting, turning the head to the left'
};

export const MEDIA_EXTENSIONS = ['mp4', 'webm', 'jpg', 'jpeg', 'png', 'webp'];

/** The supplied file for a person and posture, or null to show the drawing. */
export function mediaFor(manifest, who, shot) {
  const files = manifest?.[who] || {};
  const file = files[shot] || (shot === 'tashahhud' ? files.sit : null);
  return file ? { url: `media/salah/${who}/${file}`, video: /\.(mp4|webm)$/i.test(file) } : null;
}
