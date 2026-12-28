import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { ORDINARY } from './player';

balance(LEVELS[1], { person: ORDINARY, people: 7, oneSided: 4, idle: 28, furniture: 0.35 });
