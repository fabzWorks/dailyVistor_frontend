import axios from 'axios';

async function getUsers() {
  try {
    const response = await axios.get('http://127.0.0.1:5298/api/user');

    const users = response.data;

    console.log(users);
    console.table(users);

  } catch (error) {
    console.log(error.message);
  }
}

getUsers();