import type { ScreenFactory, ScreenId } from '../types';
import { achievementsScreen } from './achievements';
import { creditsScreen } from './credits';
import { dailyScreen } from './daily';
import { highscoresScreen } from './highscores';
import { howtoScreen } from './howto';
import { mainScreen } from './main';
import { mapsScreen } from './maps';
import { modesScreen } from './modes';
import { pauseScreen } from './pause';
import { progressScreen } from './progress';
import { resultsScreen } from './results';
import { settingsScreen } from './settings';
import { statsScreen } from './stats';
import { titleScreen } from './title';

export const SCREENS: Record<ScreenId, ScreenFactory> = {
  title: titleScreen,
  main: mainScreen,
  modes: modesScreen,
  maps: mapsScreen,
  daily: dailyScreen,
  howto: howtoScreen,
  settings: settingsScreen,
  highscores: highscoresScreen,
  stats: statsScreen,
  progress: progressScreen,
  achievements: achievementsScreen,
  credits: creditsScreen,
  results: resultsScreen,
  pause: pauseScreen,
};
