import { AppRegistry } from 'react-native';
import App from '../src/App';

AppRegistry.registerComponent('ArcadiaFan', () => App);
// react-native-web takes the DOM element as the root tag; the native type does not know that.
AppRegistry.runApplication('ArcadiaFan', { rootTag: document.getElementById('root') as never, initialProps: {} });
