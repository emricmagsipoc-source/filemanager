import { useState, useEffect } from 'react';
import { getStoredJSON, setStoredJSON } from '../utils/storage';

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => getStoredJSON(key, initialValue));

  useEffect(() => {
    setStoredJSON(key, value);
  }, [key, value]);

  return [value, setValue];
}

export default useLocalStorage;
