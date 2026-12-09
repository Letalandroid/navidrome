import React from 'react'
import { Route } from 'react-router-dom'
import Personal from './personal/Personal'
import Wrapped from './wrapped/Wrapped'

const routes = [
  <Route exact path="/personal" render={() => <Personal />} key={'personal'} />,
  <Route exact path="/wrapped" render={() => <Wrapped />} key={'wrapped'} />,
  <Route
    exact
    path="/wrapped/:year"
    render={() => <Wrapped />}
    key={'wrapped-year'}
  />,
]

export default routes
