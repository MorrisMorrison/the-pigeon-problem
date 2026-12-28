import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { EXPERIENCED } from './player';

// Whoever gets this far knows that guests and defences do not belong together.
balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5 });
