import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { BEGINNER } from './player';

balance(LEVELS[0], { person: BEGINNER, people: 11, oneSided: 12, idle: 40 });
