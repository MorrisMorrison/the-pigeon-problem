import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { EXPECTED } from './expected';

balance(LEVELS[3], { ...EXPECTED[3], parts: ['mistakes'] });
