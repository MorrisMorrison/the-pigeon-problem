import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { EXPERIENCED } from './player';

// Whoever gets this far knows that guests and defences do not belong together.
// The longest level by far, so its checks are shared between two files that run at the same time.
balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5, part: 'investing' });
