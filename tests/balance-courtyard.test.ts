import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { ORDINARY } from './player';

balance(LEVELS[2], { person: ORDINARY, people: 6, oneSided: 0, idle: 30, furniture: 0.35 });
