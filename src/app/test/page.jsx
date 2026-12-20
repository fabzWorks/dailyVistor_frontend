'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import './page.css';

export default function TestPage() {

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');

  // Get All Users
  async function getUsers() {
    try {
      const response = await axios.get(
        'http://127.0.0.1:5298/api/user'
      );

      setUsers(response.data);

    } catch (error) {
      console.log(error.message);
    }
  }

  useEffect(() => {
    getUsers();
  }, []);

  // Filter Users By Name
  const myData = users.filter((x) => {
    return (x.user_name ?? '')
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });

  return (
    <div className="test-page">

      <div className="test-container">

        {/* Header */}
        <div className="test-header">
          <div>
            <h1>Users List</h1>
            <p>All registered users</p>
          </div>

          <span className="user-count">
            {myData.length} Users
          </span>
        </div>

        {/* Search Bar */}
        <input
          type="search"
          className="search-input"
          placeholder="Search by name..."
          aria-label="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* Filtered Users List */}
        <div className="users-list">

          {myData.map((user) => (
            <div className="user-card" key={user.user_id}>

              <div className="user-avatar">
                {user.user_name?.charAt(0).toUpperCase()}
              </div>

              <div className="user-details">
                <h3>{user.user_name}</h3>
                <p>{user.user_email}</p>
              </div>

            </div>
          ))}

          {/* No User Found */}
          {search.trim() && myData.length === 0 && (
            <p className="no-user">No user found</p>
          )}

        </div>

      </div>

    </div>
  );
}