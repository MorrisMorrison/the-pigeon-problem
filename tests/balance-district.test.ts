import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { ORDINARY } from './player';

// Three cafés and a courtyard need more defences than one place, so less may go into furniture.
balance(LEVELS[3], { person: ORDINARY, people: 8, oneSided: 0, idle: 30, furniture: 0.35 });
