import type { Gender, LookingFor, Profile } from './models';

export function prefersGender(lookingFor: LookingFor, gender: Gender): boolean {
  return lookingFor === 'both' || lookingFor === gender;
}

/** Match mutuo: yo quiero su género y esa persona quiere el mío (o ambos). */
export function isMutualMatch(me: Pick<Profile, 'gender' | 'lookingFor'>, other: Pick<Profile, 'gender' | 'lookingFor'>): boolean {
  return prefersGender(me.lookingFor, other.gender) && prefersGender(other.lookingFor, me.gender);
}

export function genderLabel(gender: Gender): string {
  switch (gender) {
    case 'female':
      return 'Mujer';
    case 'male':
      return 'Hombre';
    default:
      return 'Otro';
  }
}

export function lookingForLabel(value: LookingFor): string {
  switch (value) {
    case 'female':
      return 'Mujeres';
    case 'male':
      return 'Hombres';
    default:
      return 'Ambos';
  }
}
