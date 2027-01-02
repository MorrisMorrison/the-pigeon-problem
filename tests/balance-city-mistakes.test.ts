import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { EXPECTED } from './expected';

balance(LEVELS[4], { ...EXPECTED[4], parts: ['mistakes'] });
